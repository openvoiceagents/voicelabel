// Calls for the member routes our backend adds (routes/rb_members.py). They are not in
// the generated client, which covers only the upstream's own routes.
import { client } from "@/client/client.gen";

const json = { "Content-Type": "application/json" };

export type AddedMember = { user_id: number; created_account: boolean };

/** Adds someone to the current workspace; the password is used only for a new account. */
export function addMember(body: { email: string; role: string; password?: string }) {
    return client.post<{ 201: AddedMember }, unknown>({ url: "/api/v1/organizations/members", body, headers: json });
}

export function changeMemberRole(userId: number, role: string) {
    return client.patch<{ 204: void }, unknown>({ url: `/api/v1/organizations/members/${userId}`, body: { role }, headers: json });
}
