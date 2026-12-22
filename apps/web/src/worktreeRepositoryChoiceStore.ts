import type { EnvironmentId, ProjectId, ThreadEnvMode } from "@t3tools/contracts";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { resolveStorage } from "./lib/storage";

/** The workspace the user last picked for a new thread; each part is remembered on its own. */
export interface RememberedThreadWorkspace {
  readonly envMode?: ThreadEnvMode;
  readonly startFromOrigin?: boolean;
  readonly baseBranch?: string;
}

type ProjectRefLike = { readonly environmentId: EnvironmentId; readonly projectId: ProjectId };

interface WorktreeRepositoryChoiceStore {
  /** Per logical project, the machine new threads run on; null is automatic balancing. */
  readonly runOnByLogicalProject: Readonly<Record<string, EnvironmentId | null>>;
  readonly rememberRunOn: (logicalProjectKey: string, environmentId: EnvironmentId | null) => void;
  readonly threadWorkspaceByProject: Readonly<Record<string, RememberedThreadWorkspace>>;
  readonly rememberThreadWorkspace: (
    project: ProjectRefLike,
    choice: RememberedThreadWorkspace,
  ) => void;
  /** Per project, the repositories last chosen for a new worktree thread. */
  readonly chosenByProject: Readonly<Record<string, ReadonlyArray<string>>>;
  /** Per project, the branch its repositories start from where they have it. */
  readonly baseBranchByProject: Readonly<Record<string, string>>;
  readonly setBaseBranch: (
    project: { readonly environmentId: EnvironmentId; readonly id: ProjectId },
    baseBranch: string,
  ) => void;
  readonly remember: (
    project: { readonly environmentId: EnvironmentId; readonly id: ProjectId },
    repositoryPaths: ReadonlyArray<string>,
  ) => void;
}

const projectKey = (project: { readonly environmentId: EnvironmentId; readonly id: ProjectId }) =>
  `${project.environmentId}\u0000${project.id}`;

const useWorktreeRepositoryChoiceStore = create<WorktreeRepositoryChoiceStore>()(
  persist(
    (set) => ({
      chosenByProject: {},
      baseBranchByProject: {},
      threadWorkspaceByProject: {},
      runOnByLogicalProject: {},
      rememberRunOn: (logicalProjectKey, environmentId) =>
        set((state) =>
          state.runOnByLogicalProject[logicalProjectKey] === environmentId
            ? state
            : {
                runOnByLogicalProject: {
                  ...state.runOnByLogicalProject,
                  [logicalProjectKey]: environmentId,
                },
              },
        ),
      rememberThreadWorkspace: (project, choice) =>
        set((state) => {
          const key = projectKey({ environmentId: project.environmentId, id: project.projectId });
          return {
            threadWorkspaceByProject: {
              ...state.threadWorkspaceByProject,
              [key]: { ...state.threadWorkspaceByProject[key], ...choice },
            },
          };
        }),
      setBaseBranch: (project, baseBranch) =>
        set((state) => ({
          baseBranchByProject: { ...state.baseBranchByProject, [projectKey(project)]: baseBranch },
        })),
      remember: (project, repositoryPaths) =>
        set((state) => ({
          chosenByProject: { ...state.chosenByProject, [projectKey(project)]: repositoryPaths },
        })),
    }),
    {
      name: "t3code:worktree-repository-choices:v1",
      storage: createJSONStorage(() =>
        resolveStorage(typeof window !== "undefined" ? window.localStorage : undefined),
      ),
    },
  ),
);

/** The project's last choice, which a new draft starts from; undefined before the first one. */
export function useRememberedWorktreeRepositories(
  project: { readonly environmentId: EnvironmentId; readonly id: ProjectId } | null,
): ReadonlyArray<string> | undefined {
  return useWorktreeRepositoryChoiceStore((state) =>
    project === null ? undefined : state.chosenByProject[projectKey(project)],
  );
}

/** Empty until the user names one: each repository then starts from its own default branch. */
export function useWorktreeBaseBranch(
  project: { readonly environmentId: EnvironmentId; readonly id: ProjectId } | null,
): string {
  return useWorktreeRepositoryChoiceStore((state) =>
    project === null ? "" : (state.baseBranchByProject[projectKey(project)] ?? ""),
  );
}

export function readWorktreeBaseBranch(project: {
  readonly environmentId: EnvironmentId;
  readonly id: ProjectId;
}): string {
  return useWorktreeRepositoryChoiceStore.getState().baseBranchByProject[projectKey(project)] ?? "";
}

export function setWorktreeBaseBranch(
  project: { readonly environmentId: EnvironmentId; readonly id: ProjectId },
  baseBranch: string,
): void {
  useWorktreeRepositoryChoiceStore.getState().setBaseBranch(project, baseBranch);
}

export function rememberWorktreeRepositories(
  project: { readonly environmentId: EnvironmentId; readonly id: ProjectId },
  repositoryPaths: ReadonlyArray<string>,
): void {
  useWorktreeRepositoryChoiceStore.getState().remember(project, repositoryPaths);
}

export function useRememberedWorktreeBaseBranch(
  project: ProjectRefLike | null,
): string | undefined {
  return useWorktreeRepositoryChoiceStore((state) =>
    project === null
      ? undefined
      : state.threadWorkspaceByProject[
          projectKey({ environmentId: project.environmentId, id: project.projectId })
        ]?.baseBranch,
  );
}

export function readRememberedThreadWorkspace(
  project: ProjectRefLike,
): RememberedThreadWorkspace | undefined {
  return useWorktreeRepositoryChoiceStore.getState().threadWorkspaceByProject[
    projectKey({ environmentId: project.environmentId, id: project.projectId })
  ];
}

/** New threads in the project start from this choice instead of the project's default. */
export function rememberThreadWorkspace(
  project: ProjectRefLike,
  choice: RememberedThreadWorkspace,
): void {
  useWorktreeRepositoryChoiceStore.getState().rememberThreadWorkspace(project, choice);
}

/** undefined until the user picks a machine for the project; null is automatic balancing. */
export function readRememberedRunOn(logicalProjectKey: string): EnvironmentId | null | undefined {
  return useWorktreeRepositoryChoiceStore.getState().runOnByLogicalProject[logicalProjectKey];
}

export function rememberRunOn(logicalProjectKey: string, environmentId: EnvironmentId | null) {
  useWorktreeRepositoryChoiceStore.getState().rememberRunOn(logicalProjectKey, environmentId);
}
