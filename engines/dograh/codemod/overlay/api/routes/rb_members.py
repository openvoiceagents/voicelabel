"""Team members on a branded platform: the admin adds people and sets their roles.

The upstream open-source build lists and removes members but leaves adding them and
changing roles to its paid edition. These routes use the same database calls,
permission checks and role rules as its own member routes. Public sign-up stays off:
only someone who may manage members can create an account, and only in their workspace.
"""

import asyncio

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, EmailStr

from api.db import db_client
from api.db.membership_client import LastOwnerError, MembershipNotFoundError
from api.routes.secret_safe import SecretSafeRoute
from api.schemas.auth import MIN_PASSWORD_LENGTH
from api.services.auth.password import MAX_PASSWORD_BYTES
from api.services.authz.context import AuthContext, get_auth_context, require
from api.services.authz.permissions import Perm, parse_role
from api.services.membership.service import (
    LAST_OWNER_MESSAGE,
    audit,
    ensure_can_grant,
    parse_assignable_role,
    require_dograh_managed_membership,
)
from api.utils.auth import hash_password

# SecretSafeRoute keeps the starting password out of validation error responses.
router = APIRouter(tags=["workspaces"], route_class=SecretSafeRoute)


class AddMemberRequest(BaseModel):
    email: EmailStr
    role: str
    # Needed only for someone without an account; they change it after signing in.
    password: str | None = None


class AddMemberResponse(BaseModel):
    user_id: int
    created_account: bool


class ChangeRoleRequest(BaseModel):
    role: str


def check_starting_password(password: str | None) -> str:
    if not password or len(password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=f"Set a starting password of at least {MIN_PASSWORD_LENGTH} characters.",
        )
    if len(password.encode()) > MAX_PASSWORD_BYTES:
        raise HTTPException(
            status_code=400,
            detail=f"The starting password must be at most {MAX_PASSWORD_BYTES} bytes.",
        )
    return password


@router.post(
    "/organizations/members",
    status_code=201,
    response_model=AddMemberResponse,
    dependencies=[Depends(require(Perm.MEMBERS_MANAGE))],
)
async def add_member(
    request: AddMemberRequest, context: AuthContext = Depends(get_auth_context)
) -> AddMemberResponse:
    require_dograh_managed_membership()
    role = parse_assignable_role(request.role)
    ensure_can_grant(context, role)

    user = await db_client.get_user_by_email(request.email)
    created = user is None
    if created:
        password = check_starting_password(request.password)
        password_hash = await asyncio.to_thread(hash_password, password)
        user = await db_client.create_user_with_email(
            email=request.email, password_hash=password_hash
        )
    if not await db_client.add_organization_member(
        user.id, context.organization_id, role.value
    ):
        raise HTTPException(status_code=409, detail="This person is already a member.")
    # Someone with no workspace yet starts in this one when they sign in.
    if user.selected_organization_id is None:
        await db_client.update_user_selected_organization(
            user.id, context.organization_id
        )
    audit(
        "member_added",
        actor_user_id=context.user.id,
        organization_id=context.organization_id,
        target_user_id=user.id,
        role=role.value,
        created_account=created,
    )
    return AddMemberResponse(user_id=user.id, created_account=created)


@router.patch(
    "/organizations/members/{user_id}",
    status_code=204,
    dependencies=[Depends(require(Perm.MEMBERS_MANAGE))],
)
async def change_member_role(
    user_id: int,
    request: ChangeRoleRequest,
    context: AuthContext = Depends(get_auth_context),
) -> Response:
    require_dograh_managed_membership()
    role = parse_assignable_role(request.role)
    ensure_can_grant(context, role)
    current = await db_client.get_membership_role(user_id, context.organization_id)
    if current is None:
        raise HTTPException(status_code=404, detail="Member not found")
    # Nobody may change the role of someone ranked above them.
    parsed = parse_role(current)
    if parsed is not None:
        ensure_can_grant(context, parsed)
    try:
        previous = await db_client.set_member_role(
            context.organization_id, user_id, role.value
        )
    except MembershipNotFoundError:
        raise HTTPException(status_code=404, detail="Member not found")
    except LastOwnerError:
        raise HTTPException(status_code=409, detail=LAST_OWNER_MESSAGE)
    audit(
        "member_role_changed",
        actor_user_id=context.user.id,
        organization_id=context.organization_id,
        target_user_id=user_id,
        previous_role=previous,
        role=role.value,
    )
    return Response(status_code=204)
