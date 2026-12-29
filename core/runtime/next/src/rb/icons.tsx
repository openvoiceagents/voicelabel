// Look-aware icons. The codemod points every `lucide-react` import in the app here,
// so each look draws its icon family (look.json "icons") everywhere, not only in the navigation:
//   phosphor   Phosphor (rounded, friendly; filled when active)
//   material   Material Design icons (outlined; filled when active, as Material 3 does)
//   heroicons  Heroicons mini (solid, geometric pictograms)
// Icons without a mapping fall back to Lucide. Edit core/runtime/next/icons/iconmap.json
// and run generate.cjs there; it writes glyphs.ts and the export list below.
import type { LucideIcon, LucideProps } from "lucide-react";
import * as Lucide from "lucide-react";
import type { ReactElement } from "react";

import { brandLook, type Look } from "./brand";
import { GLYPHS, SETS } from "./glyphs";
import { LOOK_LIST } from "./looks.gen";

const FAMILY = Object.fromEntries(LOOK_LIST.map((l) => [l.id, l.icons])) as Record<Look, (typeof LOOK_LIST)[number]["icons"]>;

export * from "lucide-react";

/** The glyph name a look uses for a Lucide name; `active` picks the filled form where the look has one. */
function lookIcon(name: string, look: Look = brandLook(), active = false): string | null {
  const set = SETS[name];
  if (!set) return null;
  const family = FAMILY[look];
  if (family === "phosphor") return active ? set.glassActive : set.glass;
  if (family === "material") return active ? set.materialActive : set.material;
  return set.swiss;
}

type IconProps = LucideProps & { "data-rb-active"?: unknown; ref?: unknown };

function themed(name: string, fallback: LucideIcon): LucideIcon {
  function RbIcon({ size, color, strokeWidth: _sw, absoluteStrokeWidth: _asw, ...rest }: IconProps) {
    // Navigation passes data-rb-active so the current page shows the filled form.
    const { "data-rb-active": activeProp, ref: _ref, children: _c, ...svg } = rest;
    const glyph = GLYPHS[lookIcon(name, brandLook(), activeProp === true || activeProp === "true") ?? ""];
    if (!glyph) {
      const F = fallback as unknown as (p: LucideProps) => ReactElement;
      return <F size={size} color={color} {...svg} />;
    }
    const [viewBox, fill, stroke, strokeWidth, inner] = glyph;
    const px = size ?? 24;
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={px}
        height={px}
        viewBox={viewBox}
        fill={fill === "currentColor" && color ? color : fill}
        stroke={stroke ? (stroke === "currentColor" && color ? color : stroke) : undefined}
        strokeWidth={strokeWidth || undefined}
        aria-hidden={svg["aria-label"] ? undefined : true}
        {...(svg as Record<string, unknown>)}
        dangerouslySetInnerHTML={{ __html: inner }}
      />
    );
  }
  RbIcon.displayName = `RbIcon(${name})`;
  return RbIcon as unknown as LucideIcon;
}

// <generated>
export const AlertCircle = themed("AlertCircle", Lucide.AlertCircle);
export const AlertTriangle = themed("AlertTriangle", Lucide.AlertTriangle);
export const Archive = themed("Archive", Lucide.Archive);
export const ArrowDown = themed("ArrowDown", Lucide.ArrowDown);
export const ArrowDownLeft = themed("ArrowDownLeft", Lucide.ArrowDownLeft);
export const ArrowLeft = themed("ArrowLeft", Lucide.ArrowLeft);
export const ArrowLeftRight = themed("ArrowLeftRight", Lucide.ArrowLeftRight);
export const ArrowRight = themed("ArrowRight", Lucide.ArrowRight);
export const ArrowUp = themed("ArrowUp", Lucide.ArrowUp);
export const ArrowUpCircle = themed("ArrowUpCircle", Lucide.ArrowUpCircle);
export const ArrowUpDown = themed("ArrowUpDown", Lucide.ArrowUpDown);
export const ArrowUpRight = themed("ArrowUpRight", Lucide.ArrowUpRight);
export const AudioLines = themed("AudioLines", Lucide.AudioLines);
export const BookA = themed("BookA", Lucide.BookA);
export const Bot = themed("Bot", Lucide.Bot);
export const Braces = themed("Braces", Lucide.Braces);
export const Brain = themed("Brain", Lucide.Brain);
export const BrushCleaning = themed("BrushCleaning", Lucide.BrushCleaning);
export const Calculator = themed("Calculator", Lucide.Calculator);
export const Calendar = themed("Calendar", Lucide.Calendar);
export const CalendarIcon = themed("CalendarIcon", Lucide.CalendarIcon);
export const Check = themed("Check", Lucide.Check);
export const CheckCircle2 = themed("CheckCircle2", Lucide.CheckCircle2);
export const CheckIcon = themed("CheckIcon", Lucide.CheckIcon);
export const CheckSquare = themed("CheckSquare", Lucide.CheckSquare);
export const ChevronDown = themed("ChevronDown", Lucide.ChevronDown);
export const ChevronDownIcon = themed("ChevronDownIcon", Lucide.ChevronDownIcon);
export const ChevronLeft = themed("ChevronLeft", Lucide.ChevronLeft);
export const ChevronLeftIcon = themed("ChevronLeftIcon", Lucide.ChevronLeftIcon);
export const ChevronRight = themed("ChevronRight", Lucide.ChevronRight);
export const ChevronRightIcon = themed("ChevronRightIcon", Lucide.ChevronRightIcon);
export const ChevronUpIcon = themed("ChevronUpIcon", Lucide.ChevronUpIcon);
export const ChevronsLeft = themed("ChevronsLeft", Lucide.ChevronsLeft);
export const ChevronsRight = themed("ChevronsRight", Lucide.ChevronsRight);
export const ChevronsUpDown = themed("ChevronsUpDown", Lucide.ChevronsUpDown);
export const Circle = themed("Circle", Lucide.Circle);
export const CircleDollarSign = themed("CircleDollarSign", Lucide.CircleDollarSign);
export const CircleIcon = themed("CircleIcon", Lucide.CircleIcon);
export const Clipboard = themed("Clipboard", Lucide.Clipboard);
export const Clock = themed("Clock", Lucide.Clock);
export const Code = themed("Code", Lucide.Code);
export const Code2 = themed("Code2", Lucide.Code2);
export const Cog = themed("Cog", Lucide.Cog);
export const Copy = themed("Copy", Lucide.Copy);
export const Cpu = themed("Cpu", Lucide.Cpu);
export const CreditCard = themed("CreditCard", Lucide.CreditCard);
export const Database = themed("Database", Lucide.Database);
export const Download = themed("Download", Lucide.Download);
export const Edit = themed("Edit", Lucide.Edit);
export const EllipsisVertical = themed("EllipsisVertical", Lucide.EllipsisVertical);
export const ExternalLink = themed("ExternalLink", Lucide.ExternalLink);
export const Eye = themed("Eye", Lucide.Eye);
export const EyeOff = themed("EyeOff", Lucide.EyeOff);
export const FileDiff = themed("FileDiff", Lucide.FileDiff);
export const FileDown = themed("FileDown", Lucide.FileDown);
export const FileText = themed("FileText", Lucide.FileText);
export const Fingerprint = themed("Fingerprint", Lucide.Fingerprint);
export const FlaskConical = themed("FlaskConical", Lucide.FlaskConical);
export const Folder = themed("Folder", Lucide.Folder);
export const FolderInput = themed("FolderInput", Lucide.FolderInput);
export const FolderOpen = themed("FolderOpen", Lucide.FolderOpen);
export const FolderPlus = themed("FolderPlus", Lucide.FolderPlus);
export const GitBranch = themed("GitBranch", Lucide.GitBranch);
export const Globe = themed("Globe", Lucide.Globe);
export const Hash = themed("Hash", Lucide.Hash);
export const Headphones = themed("Headphones", Lucide.Headphones);
export const History = themed("History", Lucide.History);
export const Home = themed("Home", Lucide.Home);
export const Inbox = themed("Inbox", Lucide.Inbox);
export const Info = themed("Info", Lucide.Info);
export const Key = themed("Key", Lucide.Key);
export const LayoutTemplate = themed("LayoutTemplate", Lucide.LayoutTemplate);
export const ListFilter = themed("ListFilter", Lucide.ListFilter);
export const LogOut = themed("LogOut", Lucide.LogOut);
export const Mail = themed("Mail", Lucide.Mail);
export const Maximize2 = themed("Maximize2", Lucide.Maximize2);
export const Megaphone = themed("Megaphone", Lucide.Megaphone);
export const Menu = themed("Menu", Lucide.Menu);
export const MessageCircle = themed("MessageCircle", Lucide.MessageCircle);
export const MessageSquare = themed("MessageSquare", Lucide.MessageSquare);
export const MessageSquareText = themed("MessageSquareText", Lucide.MessageSquareText);
export const Mic = themed("Mic", Lucide.Mic);
export const MicOff = themed("MicOff", Lucide.MicOff);
export const Minus = themed("Minus", Lucide.Minus);
export const Moon = themed("Moon", Lucide.Moon);
export const MoreVertical = themed("MoreVertical", Lucide.MoreVertical);
export const PanelLeftIcon = themed("PanelLeftIcon", Lucide.PanelLeftIcon);
export const Pause = themed("Pause", Lucide.Pause);
export const PenLine = themed("PenLine", Lucide.PenLine);
export const Pencil = themed("Pencil", Lucide.Pencil);
export const Phone = themed("Phone", Lucide.Phone);
export const PhoneForwarded = themed("PhoneForwarded", Lucide.PhoneForwarded);
export const PhoneOff = themed("PhoneOff", Lucide.PhoneOff);
export const Play = themed("Play", Lucide.Play);
export const Plug = themed("Plug", Lucide.Plug);
export const Plus = themed("Plus", Lucide.Plus);
export const PlusIcon = themed("PlusIcon", Lucide.PlusIcon);
export const Puzzle = themed("Puzzle", Lucide.Puzzle);
export const Radio = themed("Radio", Lucide.Radio);
export const RefreshCw = themed("RefreshCw", Lucide.RefreshCw);
export const Repeat = themed("Repeat", Lucide.Repeat);
export const Rocket = themed("Rocket", Lucide.Rocket);
export const RotateCcw = themed("RotateCcw", Lucide.RotateCcw);
export const RotateCw = themed("RotateCw", Lucide.RotateCw);
export const Save = themed("Save", Lucide.Save);
export const Search = themed("Search", Lucide.Search);
export const Send = themed("Send", Lucide.Send);
export const Settings = themed("Settings", Lucide.Settings);
export const ShieldCheck = themed("ShieldCheck", Lucide.ShieldCheck);
export const SlidersHorizontal = themed("SlidersHorizontal", Lucide.SlidersHorizontal);
export const Sparkles = themed("Sparkles", Lucide.Sparkles);
export const Split = themed("Split", Lucide.Split);
export const Square = themed("Square", Lucide.Square);
export const Star = themed("Star", Lucide.Star);
export const Sun = themed("Sun", Lucide.Sun);
export const Tag = themed("Tag", Lucide.Tag);
export const Trash = themed("Trash", Lucide.Trash);
export const Trash2 = themed("Trash2", Lucide.Trash2);
export const Trash2Icon = themed("Trash2Icon", Lucide.Trash2Icon);
export const TrendingUp = themed("TrendingUp", Lucide.TrendingUp);
export const Undo2 = themed("Undo2", Lucide.Undo2);
export const Upload = themed("Upload", Lucide.Upload);
export const UserPlus = themed("UserPlus", Lucide.UserPlus);
export const UserRound = themed("UserRound", Lucide.UserRound);
export const Users = themed("Users", Lucide.Users);
export const Variable = themed("Variable", Lucide.Variable);
export const Video = themed("Video", Lucide.Video);
export const Volume2 = themed("Volume2", Lucide.Volume2);
export const Workflow = themed("Workflow", Lucide.Workflow);
export const Wrench = themed("Wrench", Lucide.Wrench);
export const X = themed("X", Lucide.X);
export const XIcon = themed("XIcon", Lucide.XIcon);
export const Zap = themed("Zap", Lucide.Zap);
// </generated>
