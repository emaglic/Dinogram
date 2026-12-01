import {
  createSelector,
  createSlice,
  PayloadAction
} from "@reduxjs/toolkit";
import { ChartNode } from "@/types/chart/nodes";
import { ChartEdge } from "@/types/chart/edges";
import { RootState } from "@/state/store";
import { addEdge, applyNodeChanges, applyEdgeChanges } from "@xyflow/react";
import getNewChart from "@/base/chart";
import { isEqual } from "lodash";
import getBaseEdge from "@/base/edges/baseEdge";
import { v4 as uuidv4 } from "uuid";
import { fitGroupBounds, GROUP_PADDING } from "@/utils/groupBounds";
import {
  handleDragLockAxis,
  handleUpdateDimensions
} from "@/state/Chart/utils";

export interface ChartState {
  nodes: ChartNode[];
  edges: ChartEdge[];
  timestamp: number;
}

type ChartHistoryEntry =
  | {
      type: "snapshot";
      before: ChartState;
      after: ChartState;
      timestamp: number;
      atomic?: boolean;
    }
  | { type: "nodes-added"; nodes: ChartNode[]; timestamp: number }
  | {
      type: "nodes-deleted";
      nodes: { node: ChartNode; index: number }[];
      timestamp: number;
    }
  | {
      type: "nodes-updated";
      updates: { before: ChartNode; after: ChartNode }[];
      timestamp: number;
    }
  | { type: "edges-added"; edges: ChartEdge[]; timestamp: number }
  | {
      type: "edges-deleted";
      edges: { edge: ChartEdge; index: number }[];
      timestamp: number;
    }
  | {
      type: "edges-updated";
      updates: { before: ChartEdge; after: ChartEdge }[];
      timestamp: number;
    };

interface ChartHistoryState {
  present: ChartState;
  history: ChartHistoryEntry[];
  future: ChartHistoryEntry[];
  undoLimit: number;
  historyLockUntil: number | null;
  historyCooldownMs: number;
  activeNodeGesture: boolean;
}

const initialState: ChartHistoryState = {
  present: { ...getNewChart(), timestamp: Date.now() },
  history: [],
  future: [],
  undoLimit: 100,
  historyLockUntil: null,
  historyCooldownMs: 500,
  activeNodeGesture: false,
};

const pushToHistory = (
  state: ChartHistoryState,
  newEntry: { nodes: ChartNode[]; edges: ChartEdge[] }
) => {
  const newTimestamp = Date.now();
  const latest = state.present;
  const nextEntry = {
    nodes: preserveEditorData(newEntry.nodes, new Map(latest.nodes.map((node) => [node.id, node]))),
    edges: newEntry.edges,
  };

  if (state.historyLockUntil && newTimestamp < state.historyLockUntil) {
    state.present = {
      ...nextEntry,
      timestamp: newTimestamp,
    };
    return;
  }

  if (isEqual({ nodes: latest.nodes, edges: latest.edges }, nextEntry)) {
    return;
  }

  state.future = [];
  state.history.push({
    type: "snapshot",
    before: latest,
    after: { ...nextEntry, timestamp: newTimestamp },
    timestamp: newTimestamp,
  });

  if (state.history.length > state.undoLimit) {
    state.history.shift();
  }

  state.present = { ...nextEntry, timestamp: newTimestamp };
  state.historyLockUntil = null;
};

const getEditorDataPatch = (node: ChartNode) => {
  const nodeWithEditorData = node;

  if (
    nodeWithEditorData.type === "richText" &&
    nodeWithEditorData.data?.content !== undefined
  ) {
    return { content: nodeWithEditorData.data?.content };
  }

  if (
    nodeWithEditorData.type === "code" &&
    nodeWithEditorData.data?.code !== undefined
  ) {
    return { code: nodeWithEditorData.data?.code };
  }

  return null;
};

const preserveNodeEditorData = (
  node: ChartNode,
  sourceById: ReadonlyMap<string, ChartNode>
) => {
  const source = sourceById.get(node.id);
  const patch = source ? getEditorDataPatch(source) : null;
  if (!patch) return node;
  // Preserve structural sharing when the current editor content is already present.
  const unchanged = "content" in patch
    ? node.data.content === patch.content
    : isEqual(node.data.code, patch.code);
  return unchanged ? node : { ...node, data: { ...node.data, ...patch } };
};

const preserveEditorData = (
  targetNodes: ChartNode[],
  sourceById: ReadonlyMap<string, ChartNode>
) => {
  let result = targetNodes;
  targetNodes.forEach((node, index) => {
    const preserved = preserveNodeEditorData(node, sourceById);
    if (preserved === node) return;
    if (result === targetNodes) result = targetNodes.slice();
    result[index] = preserved;
  });
  return result;
};

const preserveEditorDataInHistoryEntry = (
  entry: ChartHistoryEntry,
  sourceById: ReadonlyMap<string, ChartNode>
): ChartHistoryEntry => {
  switch (entry.type) {
    case "snapshot":
      return {
        ...entry,
        before: {
          ...entry.before,
          nodes: preserveEditorData(entry.before.nodes, sourceById),
        },
        after: {
          ...entry.after,
          nodes: preserveEditorData(entry.after.nodes, sourceById),
        },
      };
    case "nodes-added":
      return {
        ...entry,
        nodes: preserveEditorData(entry.nodes, sourceById),
      };
    case "nodes-deleted":
      return {
        ...entry,
        nodes: entry.nodes.map(({ node, index }) => ({
          node: preserveNodeEditorData(node, sourceById),
          index,
        })),
      };
    case "nodes-updated":
      return {
        ...entry,
        updates: entry.updates.map(({ before, after }) => ({
          before: preserveNodeEditorData(before, sourceById),
          after: preserveNodeEditorData(after, sourceById),
        })),
      };
    default:
      return entry;
  }
};

const isSelectionOnlyChange = (change: { type?: string }) =>
  change.type === "select";

const isPositionChange = (change: { type?: string }) =>
  change.type === "position";

const isDimensionChange = (change: { type?: string }) =>
  change.type === "dimensions";

const isGeometryChange = (change: { type?: string }) =>
  isPositionChange(change) || isDimensionChange(change);

const isLiveOnlyNodeChange = (change: { type?: string }) =>
  isSelectionOnlyChange(change) || isGeometryChange(change);

const isLiveOnlyGeometryPayload = (changes: { type?: string }[]) =>
  changes.some(isGeometryChange) && changes.every(isLiveOnlyNodeChange);

const hasNodeGeometryChanged = (before: ChartNode, after: ChartNode) =>
  before.position.x !== after.position.x ||
  before.position.y !== after.position.y ||
  before.width !== after.width ||
  before.height !== after.height ||
  before.data?.rotation !== after.data?.rotation;

const stripNodeLiveOnlyFields = (node: ChartNode) => {
  const strippedNode: Partial<ChartNode> & { positionAbsolute?: unknown } = { ...node };
  const data: Partial<ChartNode["data"]> = { ...strippedNode.data };

  delete strippedNode.position;
  delete strippedNode.width;
  delete strippedNode.height;
  delete strippedNode.selected;
  delete strippedNode.dragging;
  delete strippedNode.resizing;
  delete strippedNode.measured;
  delete strippedNode.positionAbsolute;
  delete data.rotation;

  return {
    ...strippedNode,
    data,
  };
};

const isGeometryOnlySnapshotEntry = (entry: ChartHistoryEntry) => {
  if (entry.type !== "snapshot" || entry.atomic) {
    return false;
  }

  if (!isEqual(entry.before.edges, entry.after.edges)) {
    return false;
  }

  if (entry.before.nodes.length !== entry.after.nodes.length) {
    return false;
  }

  let hasLiveOnlyChange = false;
  const afterById = new Map(entry.after.nodes.map((node) => [node.id, node]));

  const onlyLiveFieldsChanged = entry.before.nodes.every((beforeNode) => {
    const afterNode = afterById.get(beforeNode.id);

    if (!afterNode) {
      return false;
    }
    if (beforeNode === afterNode) return true;

    if (
      !isEqual(
        stripNodeLiveOnlyFields(beforeNode),
        stripNodeLiveOnlyFields(afterNode)
      )
    ) {
      return false;
    }

    if (!isEqual(beforeNode, afterNode)) {
      hasLiveOnlyChange = true;
    }

    return true;
  });

  return onlyLiveFieldsChanged && hasLiveOnlyChange;
};

const pruneTrailingGeometrySnapshots = (state: ChartHistoryState) => {
  while (
    state.history.length > 0 &&
    isGeometryOnlySnapshotEntry(state.history[state.history.length - 1])
  ) {
    state.history.pop();
  }
};

const isGroupNode = (node: ChartNode) => node.type === "group";

const isGroupableNode = (node: ChartNode) =>
  node.selected &&
  !isGroupNode(node) &&
  !node.parentId &&
  node.data.visible &&
  !node.data.locked;

const getNodeWidth = (node: ChartNode) =>
  node.width ?? node.measured?.width ?? 0;

const getNodeHeight = (node: ChartNode) =>
  node.height ?? node.measured?.height ?? 0;

const createGroupNode = (
  nodes: ChartNode[],
  position: { x: number; y: number },
  width: number,
  height: number
): ChartNode =>
  ({
    id: uuidv4(),
    type: "group",
    position,
    width,
    height,
    selected: true,
    data: {
      zIndex: nodes.length,
      type: "node",
      visible: true,
      locked: false,
      iconKey: "layers",
      label: `Group [${nodes.length}]`,
      baseNodeComponent: {
        showHeader: false,
      },
      rotation: 0,
    },
  } as ChartNode);

const includeGroupedChildIds = (
  nodes: ChartNode[],
  initialIds: Set<string>
) => {
  const ids = new Set(initialIds);
  let changed = true;

  while (changed) {
    changed = false;

    nodes.forEach((node) => {
      const parentId = node.parentId;
      if (parentId && ids.has(parentId) && !ids.has(node.id)) {
        ids.add(node.id);
        changed = true;
      }
    });
  }

  return ids;
};

const getGroupedChildIds = (nodes: ChartNode[], groupId: string) => {
  const ids = includeGroupedChildIds(nodes, new Set([groupId]));
  ids.delete(groupId);
  return ids;
};

const getGroupCascadeData = (data: Partial<ChartNode["data"]>) => {
  const cascadeData: Partial<ChartNode["data"]> = {};

  if (data.visible !== undefined) {
    cascadeData.visible = data.visible;
  }

  if (data.locked !== undefined) {
    cascadeData.locked = data.locked;
  }

  return cascadeData;
};

const insertNodesAtIndexes = (
  nodes: ChartNode[],
  indexedNodes: { node: ChartNode; index: number }[]
) => {
  const nextNodes = [...nodes];
  indexedNodes
    .slice()
    .sort((a, b) => a.index - b.index)
    .forEach(({ node, index }) => {
      nextNodes.splice(index, 0, node);
    });
  return nextNodes;
};

const insertEdgesAtIndexes = (
  edges: ChartEdge[],
  indexedEdges: { edge: ChartEdge; index: number }[]
) => {
  const nextEdges = [...edges];
  indexedEdges
    .slice()
    .sort((a, b) => a.index - b.index)
    .forEach(({ edge, index }) => {
      nextEdges.splice(index, 0, edge);
    });
  return nextEdges;
};

const applyUndoEntry = (
  entry: ChartHistoryEntry,
  present: ChartState
): ChartState => {
  switch (entry.type) {
    case "snapshot":
      return entry.before;
    case "nodes-added": {
      const addedIds = new Set(entry.nodes.map((node) => node.id));
      return {
        ...present,
        nodes: present.nodes.filter((node) => !addedIds.has(node.id)),
      };
    }
    case "nodes-deleted":
      return {
        ...present,
        nodes: insertNodesAtIndexes(present.nodes, entry.nodes),
      };
    case "nodes-updated": {
      const updatesById = new Map(entry.updates.map(({ before }) => [before.id, before]));
      return {
        ...present,
        nodes: present.nodes.map((node) => updatesById.get(node.id) ?? node),
      };
    }
    case "edges-added": {
      const addedIds = new Set(entry.edges.map((edge) => edge.id));
      return {
        ...present,
        edges: present.edges.filter((edge) => !addedIds.has(edge.id)),
      };
    }
    case "edges-deleted":
      return {
        ...present,
        edges: insertEdgesAtIndexes(present.edges, entry.edges),
      };
    case "edges-updated": {
      const updatesById = new Map(entry.updates.map(({ before }) => [before.id, before]));
      return {
        ...present,
        edges: present.edges.map((edge) => updatesById.get(edge.id) ?? edge),
      };
    }
  }
};

const applyRedoEntry = (
  entry: ChartHistoryEntry,
  present: ChartState
): ChartState => {
  switch (entry.type) {
    case "snapshot":
      return entry.after;
    case "nodes-added":
      return {
        ...present,
        nodes: [...present.nodes, ...entry.nodes],
      };
    case "nodes-deleted": {
      const deletedIds = new Set(entry.nodes.map(({ node }) => node.id));
      return {
        ...present,
        nodes: present.nodes.filter((node) => !deletedIds.has(node.id)),
      };
    }
    case "nodes-updated": {
      const updatesById = new Map(entry.updates.map(({ after }) => [after.id, after]));
      return {
        ...present,
        nodes: present.nodes.map((node) => updatesById.get(node.id) ?? node),
      };
    }
    case "edges-added":
      return {
        ...present,
        edges: [...present.edges, ...entry.edges],
      };
    case "edges-deleted": {
      const deletedIds = new Set(entry.edges.map(({ edge }) => edge.id));
      return {
        ...present,
        edges: present.edges.filter((edge) => !deletedIds.has(edge.id)),
      };
    }
    case "edges-updated": {
      const updatesById = new Map(entry.updates.map(({ after }) => [after.id, after]));
      return {
        ...present,
        edges: present.edges.map((edge) => updatesById.get(edge.id) ?? edge),
      };
    }
  }
};

const pushHistoryEntry = (
  state: ChartHistoryState,
  entry: ChartHistoryEntry,
  nextPresent: ChartState
) => {
  if (
    isEqual(
      { nodes: state.present.nodes, edges: state.present.edges },
      { nodes: nextPresent.nodes, edges: nextPresent.edges }
    )
  ) {
    return;
  }

  state.future = [];
  state.history.push(entry);

  if (state.history.length > state.undoLimit) {
    state.history.shift();
  }

  state.present = nextPresent;
  state.historyLockUntil = null;
};

const chartSlice = createSlice({
  name: "chart",
  initialState,
  reducers: {
    // Node Reducers
    // ===============================================
    onNodesChange: (state, action: import("@reduxjs/toolkit").PayloadAction<[import("@xyflow/react").NodeChange<ChartNode>[], "x" | "y" | null]>) => {
      const [payload, dragLockAxis] = action.payload;

      let currentNodes = state.present.nodes;

      const updatedPayload = payload.map((p) => {
        const returnValue = handleDragLockAxis(p, currentNodes, dragLockAxis);
        // NEED TO FIX THIS
        /* returnValue = handleDimensionsLockAxis(
          returnValue,
          currentNodes,
          dragLockAxis
        ); */
        return returnValue;
      });

      // NEED TO FIX THIS
      currentNodes = handleUpdateDimensions(payload, currentNodes);

      const updatedNodes = applyNodeChanges(updatedPayload, currentNodes);

      if (state.activeNodeGesture) {
        state.present.nodes = updatedNodes;
        state.present.timestamp = Date.now();
        return;
      }

      if (payload.every(isSelectionOnlyChange)) {
        state.present.nodes = updatedNodes;
        state.present.timestamp = Date.now();
        return;
      }

      if (isLiveOnlyGeometryPayload(payload)) {
        if (state.historyLockUntil && Date.now() < state.historyLockUntil) {
          return;
        }

        state.present.nodes = updatedNodes;
        state.present.timestamp = Date.now();
        return;
      }

      pushToHistory(state, {
        nodes: updatedNodes,
        edges: state.present.edges,
      });
    },
    onSelectNode: (state, action) => {
      const { id, keyboardKeys } = action.payload;
      const updatedNodes = state.present.nodes.map(
        (node) => ({
          ...node,
          selected:
            node.id === id
              ? !node.selected
              : !keyboardKeys?.ctrl
              ? false
              : node.selected,
        })
      );

      // Clear all selected edges when selecting a node
      const updatedEdges = state.present.edges.map(
        (edge) => ({
          ...edge,
          selected: false,
        })
      );

      state.present.nodes = updatedNodes;
      state.present.edges = updatedEdges;
      state.present.timestamp = Date.now();
    },
    beginNodeGesture: (state) => {
      state.activeNodeGesture = true;
    },
    previewNodeTransform: (state, action: PayloadAction<{
      id: string; position?: { x: number; y: number }; width?: number; height?: number; rotation?: number;
    }>) => {
      const node = state.present.nodes.find((node) => node.id === action.payload.id);
      if (!node) return;
      const { position, width, height, rotation } = action.payload;
      let changed = false;
      if (position && (position.x !== node.position.x || position.y !== node.position.y)) {
        node.position = position; changed = true;
      }
      if (width !== undefined && width !== node.width) { node.width = width; changed = true; }
      if (height !== undefined && height !== node.height) { node.height = height; changed = true; }
      if (rotation !== undefined && rotation !== (node.data.rotation || 0)) { node.data.rotation = rotation; changed = true; }
      if (changed) state.present.timestamp = Date.now();
    },
    cancelNodeGesture: (state, action: PayloadAction<ChartNode>) => {
      const before = action.payload;
      const node = state.present.nodes.find((node) => node.id === before.id);
      if (node) {
        node.position = before.position;
        node.width = before.width; node.height = before.height;
        node.measured = before.measured;
        node.data.rotation = before.data.rotation;
        state.present.timestamp = Date.now();
      }
      state.activeNodeGesture = false;
    },
    commitNodeGesture: (state, action: PayloadAction<ChartNode[]>) => {
      const beforeById = new Map(action.payload.map((node) => [node.id, node]));
      const updates = state.present.nodes
        .map((after) => {
          const before = beforeById.get(after.id);
          return before && hasNodeGeometryChanged(before, after)
            ? { before, after }
            : null;
        })
        .filter(
          (update): update is { before: ChartNode; after: ChartNode } =>
            update !== null
        );

      if (updates.length === 0) {
        state.activeNodeGesture = false;
        return;
      }

      const timestamp = Date.now();
      pruneTrailingGeometrySnapshots(state);
      state.future = [];
      state.history.push({
        type: "nodes-updated",
        updates,
        timestamp,
      });

      if (state.history.length > state.undoLimit) {
        state.history.shift();
      }

      state.present.timestamp = timestamp;
      state.historyLockUntil = null;
      state.activeNodeGesture = false;
    },
    updateNodeOrder: (state, action) => {
      // An explicit drop starts a new edit, even immediately after undo/redo.
      state.historyLockUntil = null;
      pushToHistory(state, {
        nodes: action.payload,
        edges: state.present.edges,
      });
    },
    createNode: (state, action) => {
      const newNode = action.payload;
      const updatedNodes = [
        ...state.present.nodes.map((node) => ({
          ...node,
          selected: false,
        })),
        newNode,
      ];
      const timestamp = Date.now();
      pushHistoryEntry(state, {
        type: "nodes-added",
        nodes: [newNode],
        timestamp,
      }, {
        nodes: updatedNodes,
        edges: state.present.edges,
        timestamp,
      });
    },
    updateNode: (state, action) => {
      const previousNode = state.present.nodes.find(
        (node) => node.id === action.payload.id
      );
      const updatedNodes = state.present.nodes.map((node) =>
        node.id === action.payload.id ? action.payload : node
      );

      if (!previousNode) {
        return;
      }

      const timestamp = Date.now();
      pushHistoryEntry(state, {
        type: "nodes-updated",
        updates: [{ before: previousNode, after: action.payload }],
        timestamp,
      }, {
        nodes: updatedNodes,
        edges: state.present.edges,
        timestamp,
      });
    },
    updateNodes: (state, action) => {
      const updatedNodes = state.present.nodes.map(
        (node) => {
          const updatedNode = action.payload.find(
            (newNode: ChartNode) => newNode.id === node.id
          );
          return updatedNode
            ? {
                ...node,
                ...updatedNode,
                data: {
                  ...node.data,
                  ...updatedNode.data,
                },
              }
            : node;
        }
      );
      pushToHistory(state, {
        nodes: updatedNodes,
        edges: state.present.edges,
      });
    },
    pasteNodes: (
      state,
      action: PayloadAction<{
        nodes: ChartNode[];
        position: { x: number; y: number };
      }>
    ) => {
      // Deselect all current nodes.
      let updatedNodes = state.present.nodes.map(
        (node) => ({
          ...node,
          selected: false,
        })
      );

      const { nodes, position } = action.payload;

      if (nodes && nodes.length > 0) {
        // Determine the minimum x and y values among the nodes to be pasted.
        const minX = Math.min(...nodes.map((node) => node.position.x));
        const minY = Math.min(...nodes.map((node) => node.position.y));

        const newNodes = nodes.map((node, index) => {
          const offsetX = node.position.x - minX;
          const offsetY = node.position.y - minY;

          return {
            ...node,
            id: uuidv4(), // Generate a new id for the pasted node.
            selected: true,
            // Calculate the new position so that the first node's offset is (0,0)
            // and other nodes keep their spacing, scaled by a factor of 2.
            position: {
              x: position.x + offsetX,
              y: position.y + offsetY,
            },
            data: {
              ...node.data,
              label: `${node.data.label}`,
              zIndex: updatedNodes.length + index,
            },
          };
        });
        updatedNodes = [...updatedNodes, ...newNodes];
      }

      pushToHistory(state, {
        nodes: updatedNodes,
        edges: state.present.edges,
      });
    },

    duplicateNodes: (state, action: PayloadAction<ChartNode[]>) => {
      console.log("action.payload: ", action.payload);
      let updatedNodes = state.present.nodes.map(
        (node) => ({
          ...node,
          selected: false,
        })
      );

      if (action.payload) {
        const newNodes = action.payload.map((node, index) => {
          return {
            ...node,
            id: uuidv4(),
            selected: true,
            position: {
              ...node.position,
              x: node.position.x + 10,
              y: node.position.y + 10,
            },
            data: {
              ...node.data,
              label: `${node.data.label}`,
              zIndex: updatedNodes.length + index,
            },
          };
        });
        updatedNodes = [...updatedNodes, ...newNodes];
      }
      pushToHistory(state, {
        nodes: updatedNodes,
        edges: state.present.edges,
      });
    },
    deleteNodes: {
      reducer: (state, action: PayloadAction<ChartNode[] | undefined>) => {
        let updatedNodes = state.present.nodes;
        let deletedNodeIds = new Set<string>();
        if (action?.payload) {
          deletedNodeIds = new Set(action.payload.map((node) => node.id));
          deletedNodeIds = includeGroupedChildIds(
            state.present.nodes,
            deletedNodeIds
          );
          updatedNodes = updatedNodes.filter(
            (node) => !deletedNodeIds.has(node.id)
          );
        } else {
          deletedNodeIds = new Set(
            state.present.nodes
              .filter(
                (node) => node.selected && !node.data.locked && node.data.visible
              )
              .map((node) => node.id)
          );
          deletedNodeIds = includeGroupedChildIds(
            state.present.nodes,
            deletedNodeIds
          );
          updatedNodes = state.present.nodes.filter(
            (node) => !deletedNodeIds.has(node.id)
          );
        }

        const deletedNodes = state.present.nodes
          .map((node, index) => ({ node, index }))
          .filter(({ node }) => deletedNodeIds.has(node.id));

        const timestamp = Date.now();
        pushHistoryEntry(state, {
          type: "nodes-deleted",
          nodes: deletedNodes,
          timestamp,
        }, {
          nodes: updatedNodes,
          edges: state.present.edges,
          timestamp,
        });
      },
      prepare: (payload?: ChartNode[]) => ({ payload }),
    },
    updateNodeData: (state, action) => {
      const previousNode = state.present.nodes.find(
        (node) => node.id === action.payload.id
      );
      const cascadeData =
        previousNode && isGroupNode(previousNode)
          ? getGroupCascadeData(action.payload.data)
          : {};
      const cascadedChildIds =
        Object.keys(cascadeData).length > 0 && previousNode
          ? getGroupedChildIds(state.present.nodes, previousNode.id)
          : new Set<string>();
      const updates: { before: ChartNode; after: ChartNode }[] = [];
      const updatedNodes = state.present.nodes.map((node) => {
        let after = node;
        if (node.id === action.payload.id) {
          after = { ...node, data: { ...node.data, ...action.payload.data } };
        } else if (cascadedChildIds.has(node.id)) {
          after = { ...node, data: { ...node.data, ...cascadeData } };
        }
        if (after === node || isEqual(node, after)) return node;
        updates.push({ before: node, after });
        return after;
      });

      if (!previousNode || updates.length === 0) {
        return;
      }

      const timestamp = Date.now();
      pushHistoryEntry(state, {
        type: "nodes-updated",
        updates,
        timestamp,
      }, {
        nodes: updatedNodes,
        edges: state.present.edges,
        timestamp,
      });
    },
    updateNodeDataWithoutHistory: (state, action) => {
      const currentEntry = state.present;
      currentEntry.nodes = currentEntry.nodes.map((node) =>
        node.id === action.payload.id
          ? { ...node, data: { ...node.data, ...action.payload.data } }
          : node
      );
      currentEntry.timestamp = Date.now();
    },
    groupSelectedNodes: (state) => {
      const selectedCandidates = state.present.nodes.filter(
        (node) => node.selected
      );
      const selectedNodes = selectedCandidates.filter(isGroupableNode);

      if (
        selectedNodes.length < 2 ||
        selectedNodes.length !== selectedCandidates.length
      ) {
        return;
      }

      const selectedIds = new Set(selectedNodes.map((node) => node.id));
      const firstSelectedIndex = state.present.nodes.findIndex((node) =>
        selectedIds.has(node.id)
      );
      const minX = Math.min(...selectedNodes.map((node) => node.position.x));
      const minY = Math.min(...selectedNodes.map((node) => node.position.y));
      const maxX = Math.max(
        ...selectedNodes.map((node) => node.position.x + getNodeWidth(node))
      );
      const maxY = Math.max(
        ...selectedNodes.map((node) => node.position.y + getNodeHeight(node))
      );
      const groupPosition = {
        x: minX - GROUP_PADDING,
        y: minY - GROUP_PADDING,
      };
      const groupNode = createGroupNode(
        state.present.nodes,
        groupPosition,
        maxX - minX + GROUP_PADDING * 2,
        maxY - minY + GROUP_PADDING * 2
      );

      const groupedChildren = state.present.nodes
        .filter((node) => selectedIds.has(node.id))
        .map(
          (node) =>
            ({
              ...node,
              selected: false,
              parentId: groupNode.id,
              position: {
                x: node.position.x - groupPosition.x,
                y: node.position.y - groupPosition.y,
              },
            } as ChartNode)
        );

      const groupedChildrenById = new Map(
        groupedChildren.map((node) => [node.id, node])
      );
      const nextNodes: ChartNode[] = [];

      state.present.nodes.forEach((node, index) => {
        if (index === firstSelectedIndex) {
          nextNodes.push(groupNode);
        }

        const groupedChild = groupedChildrenById.get(node.id);
        if (groupedChild) {
          nextNodes.push(groupedChild);
          return;
        }

        nextNodes.push({ ...node, selected: false });
      });

      const timestamp = Date.now();
      const nextPresent = {
        nodes: nextNodes,
        edges: state.present.edges.map((edge) => ({
          ...edge,
          selected: false,
        })),
        timestamp,
      };

      pushHistoryEntry(
        state,
        {
          type: "snapshot",
          before: state.present,
          after: nextPresent,
          timestamp,
        },
        nextPresent
      );
    },
    ungroupSelectedNodes: (state) => {
      const selectedGroupIds = new Set(
        state.present.nodes
          .filter((node) => node.selected && isGroupNode(node))
          .map((node) => node.id)
      );

      if (selectedGroupIds.size === 0) {
        return;
      }

      const groupById = new Map(
        state.present.nodes
          .filter((node) => selectedGroupIds.has(node.id))
          .map((node) => [node.id, node])
      );

      const nextNodes = state.present.nodes.flatMap((node) => {
        if (selectedGroupIds.has(node.id)) {
          return [];
        }

        const parentId = node.parentId;
        const groupNode = parentId ? groupById.get(parentId) : null;

        if (!groupNode) {
          return [{ ...node, selected: false }];
        }

        const ungroupedNode = { ...node };
        delete ungroupedNode.parentId;
        delete ungroupedNode.extent;
        delete ungroupedNode.expandParent;

        return [
          {
            ...ungroupedNode,
            selected: true,
            position: {
              x: groupNode.position.x + node.position.x,
              y: groupNode.position.y + node.position.y,
            },
          } as ChartNode,
        ];
      });

      const timestamp = Date.now();
      const nextPresent = {
        nodes: nextNodes,
        edges: state.present.edges.map((edge) => ({
          ...edge,
          selected: false,
        })),
        timestamp,
      };

      pushHistoryEntry(
        state,
        {
          type: "snapshot",
          before: state.present,
          after: nextPresent,
          timestamp,
        },
        nextPresent
      );
    },

    // Edge Reducers
    // ===============================================
    onConnect: (state, action) => {
      const edges = state.present.edges;
      const updatedEdges = addEdge(
        {
          ...action.payload,
          ...getBaseEdge(edges),
          type: "customEdge",
          selected: true,
        },
        state.present.edges
      );
      const addedEdges = updatedEdges.filter(
        (edge) => !edges.some((existingEdge) => existingEdge.id === edge.id)
      );
      const timestamp = Date.now();
      pushHistoryEntry(state, {
        type: "edges-added",
        edges: addedEdges,
        timestamp,
      }, {
        nodes: state.present.nodes,
        edges: updatedEdges,
        timestamp,
      });
    },
    onEdgesChange: (state, action) => {
      const updatedEdges = applyEdgeChanges(
        action.payload,
        state.present.edges
      );

      if (action.payload.every(isSelectionOnlyChange)) {
        state.present.edges = updatedEdges;
        state.present.timestamp = Date.now();
        return;
      }

      pushToHistory(state, {
        nodes: state.present.nodes,
        edges: updatedEdges,
      });
    },
    onSelectEdge: (state, action) => {
      const { id, keyboardKeys } = action.payload;
      const updatedEdges = state.present.edges.map(
        (edge) => ({
          ...edge,
          selected:
            edge.id === id
              ? !edge.selected
              : !keyboardKeys?.ctrl
              ? false
              : edge.selected,
        })
      );

      // Clear all selected nodes when selecting an edge
      const updatedNodes = state.present.nodes.map(
        (node) => ({
          ...node,
          selected: false,
        })
      );

      state.present.nodes = updatedNodes;
      state.present.edges = updatedEdges;
      state.present.timestamp = Date.now();
    },
    updateEdgeOrder: (state, action) => {
      state.historyLockUntil = null;
      pushToHistory(state, {
        nodes: state.present.nodes,
        edges: action.payload,
      });
    },
    createEdge: (state, action) => {
      const newEdge = action.payload;
      const updatedEdges = [
        ...state.present.edges.map((edge) => ({
          ...edge,
          selected: false,
        })),
        newEdge,
      ];
      const timestamp = Date.now();
      pushHistoryEntry(state, {
        type: "edges-added",
        edges: [newEdge],
        timestamp,
      }, {
        nodes: state.present.nodes,
        edges: updatedEdges,
        timestamp,
      });
    },
    updateEdge: (state, action) => {
      const previousEdge = state.present.edges.find(
        (edge) => edge.id === action.payload.id
      );
      const updatedEdges = state.present.edges.map((edge) =>
        edge.id === action.payload.id ? action.payload : edge
      );

      if (!previousEdge) {
        return;
      }

      const timestamp = Date.now();
      pushHistoryEntry(state, {
        type: "edges-updated",
        updates: [{ before: previousEdge, after: action.payload }],
        timestamp,
      }, {
        nodes: state.present.nodes,
        edges: updatedEdges,
        timestamp,
      });
    },
    updateEdges: (state, action?: PayloadAction<ChartEdge[]> | undefined) => {
      const updatedEdges = state.present.edges.map(
        (edge) => {
          const updatedEdge = action?.payload.find(
            (newEdge) => newEdge.id === edge.id
          );
          return updatedEdge
            ? {
                ...edge,
                ...updatedEdge,
                data: {
                  ...edge.data,
                  ...updatedEdge.data,
                },
              }
            : edge;
        }
      );
      pushToHistory(state, {
        nodes: state.present.nodes,
        edges: updatedEdges,
      });
    },
    deleteEdges: {
      reducer: (state, action: PayloadAction<ChartEdge[] | undefined>) => {
        let updatedEdges = state.present.edges;
        let deletedEdgeIds = new Set<string>();
        if (action?.payload) {
          deletedEdgeIds = new Set(action.payload.map((edge) => edge.id));
          updatedEdges = updatedEdges.filter(
            (edge) => !deletedEdgeIds.has(edge.id)
          );
        } else {
          deletedEdgeIds = new Set(
            state.present.edges
              .filter(
                (edge) => edge.selected && !edge.data.locked && edge.data.visible
              )
              .map((edge) => edge.id)
          );
          updatedEdges = state.present.edges.filter(
            (edge) => !edge.selected || edge.data.locked || !edge.data.visible
          );
        }

        const deletedEdges = state.present.edges
          .map((edge, index) => ({ edge, index }))
          .filter(({ edge }) => deletedEdgeIds.has(edge.id));

        const timestamp = Date.now();
        pushHistoryEntry(state, {
          type: "edges-deleted",
          edges: deletedEdges,
          timestamp,
        }, {
          nodes: state.present.nodes,
          edges: updatedEdges,
          timestamp,
        });
      },
      prepare: (payload?: ChartEdge[]) => ({ payload }),
    },
    updateEdgeData: (state, action) => {
      const previousEdge = state.present.edges.find(
        (edge) => edge.id === action.payload.id
      );
      const updatedEdges = state.present.edges.map((edge) =>
        edge.id === action.payload.id
          ? { ...edge, data: { ...edge.data, ...action.payload.data } }
          : edge
      );

      const nextEdge = updatedEdges.find((edge) => edge.id === action.payload.id);

      if (!previousEdge || !nextEdge) {
        return;
      }

      const timestamp = Date.now();
      pushHistoryEntry(state, {
        type: "edges-updated",
        updates: [{ before: previousEdge, after: nextEdge }],
        timestamp,
      }, {
        nodes: state.present.nodes,
        edges: updatedEdges,
        timestamp,
      });
    },

    // Global Actions
    // ===============================================
    loadChart: (state, action: PayloadAction<ChartState>) => {
      // Opening a document is a session boundary, never an undoable edit.
      state.present = { ...action.payload, timestamp: Date.now() };
      state.history = [];
      state.future = [];
      state.activeNodeGesture = false;
      state.historyLockUntil = null;
    },
    replaceChart: (state, action) => {
      const newEntry = {
        nodes: action.payload.nodes,
        edges: action.payload.edges,
      };
      pushToHistory(state, { nodes: newEntry.nodes, edges: newEntry.edges });
    },
    undo: (state) => {
      const entry = state.history.pop();

      if (entry) {
        const currentNodes = state.present.nodes;
        const sourceById = new Map(currentNodes.map((node) => [node.id, node]));
        const nextEntry = preserveEditorDataInHistoryEntry(entry, sourceById);
        const nextPresent = applyUndoEntry(nextEntry, state.present);
        state.present = {
          ...nextPresent,
          nodes: preserveEditorData(nextPresent.nodes, sourceById),
          timestamp: Date.now(),
        };
        state.future.push(nextEntry);
        state.historyLockUntil = Date.now() + state.historyCooldownMs;
      }
    },
    redo: (state) => {
      const entry = state.future.pop();

      if (entry) {
        const currentNodes = state.present.nodes;
        const sourceById = new Map(currentNodes.map((node) => [node.id, node]));
        const nextEntry = preserveEditorDataInHistoryEntry(entry, sourceById);
        const nextPresent = applyRedoEntry(nextEntry, state.present);
        state.present = {
          ...nextPresent,
          nodes: preserveEditorData(nextPresent.nodes, sourceById),
          timestamp: Date.now(),
        };
        state.history.push(nextEntry);
        state.historyLockUntil = Date.now() + state.historyCooldownMs;
      }
    },
  },
});

export const {
  onNodesChange,
  onSelectNode,
  beginNodeGesture,
  previewNodeTransform,
  cancelNodeGesture,
  commitNodeGesture,
  updateNodeOrder,
  createNode,
  updateNode,
  updateNodes,
  pasteNodes,
  duplicateNodes,
  deleteNodes,
  updateNodeData,
  updateNodeDataWithoutHistory,
  groupSelectedNodes,
  ungroupSelectedNodes,

  onEdgesChange,
  onConnect,
  onSelectEdge,
  updateEdgeOrder,
  createEdge,
  updateEdge,
  updateEdges,
  deleteEdges,
  updateEdgeData,

  replaceChart,
  loadChart,
  undo,
  redo,
} = chartSlice.actions;

export const selectChart = createSelector(
  (state: RootState) => state.chart,
  (chart) => chart.present
);

export const selectNodes = createSelector(selectChart, (chart) => chart.nodes);

export const selectEdges = createSelector(selectChart, (chart) => chart.edges);

export const selectNodeById = createSelector(
  [selectNodes, (_: RootState, id: string) => id],
  (nodes, id) => nodes.find((node) => node.id === id)
);

export const selectEdgeById = createSelector(
  [selectEdges, (_: RootState, id: string) => id],
  (edges, id) => edges.find((edge) => edge.id === id)
);

export const selectSelectedNodes = createSelector(selectNodes, (nodes) =>
  nodes.filter((node) => node.selected)
);

export const selectSelectedEdges = createSelector(selectEdges, (edges) =>
  edges.filter((edge) => edge.selected)
);

export const selectCanGroupSelectedNodes = createSelector(
  [selectSelectedNodes, selectSelectedEdges],
  (nodes, edges) =>
    edges.length === 0 &&
    nodes.length > 1 &&
    nodes.every(
      (node) =>
        node.type !== "group" &&
        !node.parentId &&
        node.data.visible &&
        !node.data.locked
    )
);

export const selectCanUngroupSelectedNodes = createSelector(
  selectSelectedNodes,
  (nodes) => nodes.some((node) => node.type === "group")
);

// During a pointer gesture the frame renders its live bounds without moving the
// parent's coordinate system underneath React Flow's drag/resize calculations.
// Rebase before committing so the complete adjustment is one history entry.
const reducer: typeof chartSlice.reducer = (state, action) => {
  let input = state;
  if (input && action.type === commitNodeGesture.type) {
    const nodes = fitGroupBounds(input.present.nodes);
    if (nodes !== input.present.nodes) input = { ...input, present: { ...input.present, nodes } };
  }
  const next = chartSlice.reducer(input, action);
  if (next.activeNodeGesture || next.present.nodes === state?.present.nodes) return next;
  const nodes = fitGroupBounds(next.present.nodes);
  if (nodes === next.present.nodes) return next;
  const present = { ...next.present, nodes };
  const last = next.history[next.history.length - 1];
  // Property edits, membership changes and loading can also fit a frame. Keep
  // their derived geometry together with the initiating operation on replay.
  const newEntry = last && last !== state?.history[state.history.length - 1] &&
    action.type !== undo.type && action.type !== redo.type;
  const history = newEntry && state
    ? [...next.history.slice(0, -1), { type: "snapshot" as const, atomic: true, before: state.present, after: present, timestamp: last.timestamp }]
    : next.history;
  return { ...next, present, history };
};

export default reducer;
