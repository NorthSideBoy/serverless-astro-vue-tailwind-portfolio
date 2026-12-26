import type { AstroComponent } from '@lucide/astro'
import ArrowDown from '@lucide/astro/icons/arrow-down'
import ArrowLeft from '@lucide/astro/icons/arrow-left'
import ArrowRight from '@lucide/astro/icons/arrow-right'
import ArrowUp from '@lucide/astro/icons/arrow-up'
import ArrowUpRight from '@lucide/astro/icons/arrow-up-right'
import CalendarDays from '@lucide/astro/icons/calendar-days'
import ChartColumn from '@lucide/astro/icons/chart-column'
import Check from '@lucide/astro/icons/check'
import CheckCheck from '@lucide/astro/icons/check-check'
import ChevronDown from '@lucide/astro/icons/chevron-down'
import ChevronLeft from '@lucide/astro/icons/chevron-left'
import ChevronRight from '@lucide/astro/icons/chevron-right'
import ChevronUp from '@lucide/astro/icons/chevron-up'
import CircleCheck from '@lucide/astro/icons/circle-check'
import CircleDot from '@lucide/astro/icons/circle-dot'
import CircleExclamationPoint from '@lucide/astro/icons/circle-exclamation-point'
import Clock from '@lucide/astro/icons/clock'
import Cloud from '@lucide/astro/icons/cloud'
import Code from '@lucide/astro/icons/code'
import Copy from '@lucide/astro/icons/copy'
import Database from '@lucide/astro/icons/database'
import Download from '@lucide/astro/icons/download'
import Ellipsis from '@lucide/astro/icons/ellipsis'
import ExternalLink from '@lucide/astro/icons/external-link'
import Eye from '@lucide/astro/icons/eye'
import File from '@lucide/astro/icons/file'
import FileText from '@lucide/astro/icons/file-text'
import Folder from '@lucide/astro/icons/folder'
import GalleryHorizontal from '@lucide/astro/icons/gallery-horizontal'
import GripVertical from '@lucide/astro/icons/grip-vertical'
import HardDrive from '@lucide/astro/icons/hard-drive'
import Heading2 from '@lucide/astro/icons/heading-2'
import Image from '@lucide/astro/icons/image'
import Inbox from '@lucide/astro/icons/inbox'
import Languages from '@lucide/astro/icons/languages'
import Layers from '@lucide/astro/icons/layers'
import LayoutDashboard from '@lucide/astro/icons/layout-dashboard'
import Link from '@lucide/astro/icons/link'
import List from '@lucide/astro/icons/list'
import LogOut from '@lucide/astro/icons/log-out'
import Mail from '@lucide/astro/icons/mail'
import Menu from '@lucide/astro/icons/menu'
import MessageSquare from '@lucide/astro/icons/message-square'
import Moon from '@lucide/astro/icons/moon'
import Pencil from '@lucide/astro/icons/pencil'
import Plus from '@lucide/astro/icons/plus'
import Plug from '@lucide/astro/icons/plug'
import Quote from '@lucide/astro/icons/quote'
import Redo2 from '@lucide/astro/icons/redo-2'
import RefreshCw from '@lucide/astro/icons/refresh-cw'
import RotateCcw from '@lucide/astro/icons/rotate-ccw'
import RotateCcwClock from '@lucide/astro/icons/rotate-ccw-clock'
import Save from '@lucide/astro/icons/save'
import Search from '@lucide/astro/icons/search'
import SeparatorHorizontal from '@lucide/astro/icons/separator-horizontal'
import ShieldCheck from '@lucide/astro/icons/shield-check'
import Star from '@lucide/astro/icons/star'
import Sun from '@lucide/astro/icons/sun'
import Table from '@lucide/astro/icons/table'
import Terminal from '@lucide/astro/icons/terminal'
import Trash from '@lucide/astro/icons/trash'
import TriangleExclamationPoint from '@lucide/astro/icons/triangle-exclamation-point'
import Type from '@lucide/astro/icons/type'
import Undo2 from '@lucide/astro/icons/undo-2'
import Upload from '@lucide/astro/icons/upload'
import User from '@lucide/astro/icons/user'
import Video from '@lucide/astro/icons/video'
import Webhook from '@lucide/astro/icons/webhook'
import X from '@lucide/astro/icons/x'
import type { UiIconName } from '@/components/ui/icon-names'

export const uiIconComponents = {
  'arrow-down': ArrowDown,
  'arrow-left': ArrowLeft,
  'arrow-right': ArrowRight,
  'arrow-up': ArrowUp,
  'arrow-up-right': ArrowUpRight,
  'calendar-days': CalendarDays,
  'chart-column': ChartColumn,
  check: Check,
  'check-check': CheckCheck,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'chevron-up': ChevronUp,
  'circle-check': CircleCheck,
  'circle-dot': CircleDot,
  'circle-exclamation-point': CircleExclamationPoint,
  clock: Clock,
  cloud: Cloud,
  code: Code,
  copy: Copy,
  database: Database,
  download: Download,
  ellipsis: Ellipsis,
  'external-link': ExternalLink,
  eye: Eye,
  file: File,
  'file-text': FileText,
  folder: Folder,
  'gallery-horizontal': GalleryHorizontal,
  'grip-vertical': GripVertical,
  'hard-drive': HardDrive,
  'heading-2': Heading2,
  image: Image,
  inbox: Inbox,
  languages: Languages,
  layers: Layers,
  'layout-dashboard': LayoutDashboard,
  link: Link,
  list: List,
  'log-out': LogOut,
  mail: Mail,
  menu: Menu,
  'message-square': MessageSquare,
  moon: Moon,
  pencil: Pencil,
  plus: Plus,
  plug: Plug,
  quote: Quote,
  'redo-2': Redo2,
  'refresh-cw': RefreshCw,
  'rotate-ccw': RotateCcw,
  'rotate-ccw-clock': RotateCcwClock,
  save: Save,
  search: Search,
  'separator-horizontal': SeparatorHorizontal,
  'shield-check': ShieldCheck,
  star: Star,
  sun: Sun,
  table: Table,
  terminal: Terminal,
  trash: Trash,
  'triangle-exclamation-point': TriangleExclamationPoint,
  type: Type,
  'undo-2': Undo2,
  upload: Upload,
  user: User,
  video: Video,
  webhook: Webhook,
  x: X,
} satisfies Record<UiIconName, AstroComponent>
