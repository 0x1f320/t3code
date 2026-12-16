import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { groupIconFallbacks } from "@t3tools/client-runtime/state/project-grouping";
import type { ContextMenuSource } from "@t3tools/contracts";
import { CheckCheckIcon, ChevronDownIcon, PinIcon, PlusIcon } from "lucide-react";
import { msg, part, plural, T, useGT, useMessages, Var } from "gt-react";
import { memo, type DragEvent } from "react";

import { cn } from "~/lib/utils";
import { textDirection } from "~/textDirection";
import { contextMenuSourceOf } from "../../contextMenuSource";
import type { SidebarProjectSnapshot } from "../../sidebarProjectGrouping";
import { useUiStateStore } from "../../uiStateStore";
import {
  isSidebarThreadDone,
  resolveSidebarFolderStatus,
  resolveThreadLastVisitedAt,
} from "../Sidebar.logic";
import { ProjectFavicon } from "../ProjectFavicon";
import { Button } from "../ui/button";
import { Spinner } from "../ui/spinner";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { threadFolderDropAttributes } from "./SidebarThreadFolderHeader";
import type { ProjectFolderDropEdge } from "./useProjectFolderOrder";

const FOLDER_DOT_CLASS_NAME = {
  attention: "bg-warning",
  failed: "bg-error",
  unread: "bg-success",
} as const;

// Trailing indicators make room for the header's hover actions, which sit over them.
const UNDER_ACTIONS_CLASS_NAME =
  "group-hover/project-folder:invisible group-has-[[data-sidebar-action-for]:focus]/project-folder:invisible pointer-coarse:invisible";

const FOLDER_DOT_LABEL = {
  attention: msg({ context: "project folder status, read after its name" })`, needs you`,
  failed: msg({ context: "project folder status, read after its name" })`, failed`,
  unread: msg({ context: "project folder status, read after its name" })`, done`,
} as const;

/** The folder's sidebar tree row; its thread rows name it as their parent. */
export function sidebarFolderRowId(projectKey: string) {
  return `folder:${projectKey}`;
}

/**
 * A project folder in the boring sidebar. It reads like a shelf header: a trailing
 * count and chevron, with the count only while closed and a status dot whenever hidden
 * threads need you. Its Done threads, open or hidden, can be marked read from the header
 * in one go.
 */
export const SidebarProjectFolderHeader = memo(function SidebarProjectFolderHeader(props: {
  group: SidebarProjectSnapshot;
  /** The collection row this folder sits under, if any. */
  navigationParent?: string | undefined;
  collapsed: boolean;
  threads: readonly EnvironmentThreadShell[];
  hiddenThreads: readonly EnvironmentThreadShell[];
  onToggle: (group: SidebarProjectSnapshot) => void;
  onNewThread: (group: SidebarProjectSnapshot) => void;
  onMarkDoneRead: (doneThreads: readonly EnvironmentThreadShell[]) => void;
  onContextMenu: (
    group: SidebarProjectSnapshot,
    position: { x: number; y: number },
    source: ContextMenuSource,
    doneThreads: readonly EnvironmentThreadShell[],
  ) => void;
  dragging: boolean;
  dropEdge: ProjectFolderDropEdge | null;
  /** A thread dragged here leaves its folder for the project folder itself. */
  threadDropTarget: boolean;
  onDragStart: (group: SidebarProjectSnapshot, event: DragEvent) => void;
  onDragOver: (group: SidebarProjectSnapshot, event: DragEvent) => void;
  onDragLeave: (group: SidebarProjectSnapshot, event: DragEvent) => void;
  onDrop: (group: SidebarProjectSnapshot, event: DragEvent) => void;
  onDragEnd: () => void;
}) {
  const gt = useGT();
  const m = useMessages();
  const { group, collapsed, hiddenThreads } = props;
  const rowId = sidebarFolderRowId(group.projectKey);
  const localLastVisitedAtById = useUiStateStore((state) => state.threadLastVisitedAtById);
  const withVisit = (thread: EnvironmentThreadShell) => ({
    ...thread,
    lastVisitedAt: resolveThreadLastVisitedAt(
      thread.lastVisitedAt,
      localLastVisitedAtById[scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id))],
    ),
  });
  const status =
    hiddenThreads.length > 0 ? resolveSidebarFolderStatus(hiddenThreads.map(withVisit)) : null;
  const doneThreads = props.threads.filter((thread) => isSidebarThreadDone(withVisit(thread)));
  const markDoneReadLabel = gt`${plural(
    { count: doneThreads.length },
    {
      one: part`Mark ${{ count: doneThreads.length }} done thread in ${{ project: group.displayName }} as read`,
      other: part`Mark ${{ count: doneThreads.length }} done threads in ${{ project: group.displayName }} as read`,
    },
  )}`;
  return (
    <li
      data-testid="sidebar-project-folder"
      draggable={!group.archived}
      onDragStart={(event) => props.onDragStart(group, event)}
      onDragOver={(event) => props.onDragOver(group, event)}
      onDragLeave={(event) => props.onDragLeave(group, event)}
      onDrop={(event) => props.onDrop(group, event)}
      onDragEnd={props.onDragEnd}
      className={cn(
        "group/project-folder relative mt-2 list-none first:mt-0",
        props.dragging && "opacity-50",
      )}
    >
      {props.dropEdge ? (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-1 h-0.5 rounded-full bg-primary",
            props.dropEdge === "before" ? "-top-1.25" : "-bottom-0.5",
          )}
        />
      ) : null}
      <button
        type="button"
        data-sidebar-row={rowId}
        data-sidebar-parent={props.navigationParent}
        data-project-folder={group.projectKey}
        {...threadFolderDropAttributes(group.projectKey, null)}
        aria-expanded={!collapsed}
        onClick={() => props.onToggle(group)}
        onContextMenu={(event) => {
          event.preventDefault();
          props.onContextMenu(
            group,
            { x: event.clientX, y: event.clientY },
            contextMenuSourceOf(event),
            doneThreads,
          );
        }}
        className={cn(
          "flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-(--control-radius) px-(--sidebar-row-content-inset) text-left outline-none hover:bg-sidebar-row-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-thread-move-over:bg-sidebar-row-hover data-thread-move-over:ring-1 data-thread-move-over:ring-inset data-thread-move-over:ring-primary/70",
          props.threadDropTarget && "bg-primary/5 ring-1 ring-inset ring-primary/40",
        )}
      >
        <ProjectFavicon
          project={group}
          fallbackProjects={groupIconFallbacks(group.memberProjects, group)}
          className="pointer-events-none size-4 shrink-0"
        />
        <span
          className="min-w-0 flex-1 truncate text-sm font-medium text-sidebar-foreground/90"
          dir={textDirection(group.displayName)}
        >
          {group.displayName}
        </span>
        {group.pinned ? (
          <PinIcon
            aria-label={gt`Pinned`}
            role="img"
            className="size-3 shrink-0 text-sidebar-muted-foreground"
          />
        ) : null}
        {status?.working ? (
          <Spinner
            aria-label={gt`working`}
            size="xs"
            tone="muted"
            className={cn("shrink-0", doneThreads.length > 0 && UNDER_ACTIONS_CLASS_NAME)}
          />
        ) : null}
        {status?.dot ? (
          <span
            className={cn(
              "size-1.5 shrink-0 rounded-full",
              FOLDER_DOT_CLASS_NAME[status.dot],
              doneThreads.length > 0 && UNDER_ACTIONS_CLASS_NAME,
            )}
          >
            <span className="sr-only">{m(FOLDER_DOT_LABEL[status.dot])}</span>
          </span>
        ) : null}
        {collapsed && hiddenThreads.length > 0 ? (
          <span
            className={cn(
              "shrink-0 text-xs tabular-nums text-sidebar-muted-foreground",
              UNDER_ACTIONS_CLASS_NAME,
            )}
          >
            {hiddenThreads.length}
          </span>
        ) : null}
        <ChevronDownIcon
          aria-hidden
          className={cn(
            "size-3 shrink-0 text-sidebar-muted-foreground transition-transform",
            collapsed && "-rotate-90",
          )}
        />
      </button>
      {/* Sits over the count, which hides on hover or focus, and left of the chevron. */}
      <span className="absolute inset-y-0 right-6 flex items-center opacity-0 focus-within:opacity-100 group-hover/project-folder:opacity-100 pointer-coarse:opacity-100">
        {doneThreads.length > 0 ? (
          <SharedTooltipTrigger
            render={
              <Button
                data-sidebar-action-for={rowId}
                size="icon-xs"
                variant="ghost-muted"
                aria-label={markDoneReadLabel}
                onClick={() => props.onMarkDoneRead(doneThreads)}
              />
            }
            label={markDoneReadLabel}
          >
            <CheckCheckIcon aria-hidden />
          </SharedTooltipTrigger>
        ) : null}
        <SharedTooltipTrigger
          render={
            <Button
              data-sidebar-action-for={rowId}
              size="icon-xs"
              variant="ghost-muted"
              aria-label={gt`New thread in ${{ project: group.displayName }}`}
              onClick={() => props.onNewThread(group)}
            />
          }
          label={
            <>
              <T>
                New thread in <Var>{group.displayName}</Var>
              </T>
            </>
          }
        >
          <PlusIcon aria-hidden />
        </SharedTooltipTrigger>
      </span>
    </li>
  );
});
