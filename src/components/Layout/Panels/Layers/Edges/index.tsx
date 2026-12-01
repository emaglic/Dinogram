import { useMemo } from "react";
import { useSelector, useDispatch } from "react-redux";
import { selectEdges, updateEdgeOrder } from "@/state/Chart/chartSlice";
import InsertionList from "@/components/DragAndDrop/InsertionList";
import EdgeLayer from "./EdgeLayer";
import { selectKeyboardKeys } from "@/state/Settings/settingsSlice";
import type { LayerPlacement } from "@/utils/layerInsertion";

const LayersPanel = () => {
  const keyboardKeys = useSelector(selectKeyboardKeys);
  const dispatch = useDispatch();
  const edges = useSelector(selectEdges);
  const localLayers = useMemo(() => [...edges].reverse(), [edges]);

  const handleDrop = (id: string, { beforeId }: LayerPlacement) => {
    if (beforeId === id) return;
    const active = localLayers.find(edge => edge.id === id);
    if (!active) return;
    const array = localLayers.filter(edge => edge.id !== id);
    const index = beforeId === null ? array.length : array.findIndex(edge => edge.id === beforeId);
    if (index < 0) return;
    array.splice(index, 0, active);
    if (array.every((edge, index) => edge.id === localLayers[index].id)) return;
    const updatedArray = [...array].reverse().map((item, index) => {
      return { ...item, data: { ...item.data, zIndex: index } };
    });

    dispatch(updateEdgeOrder(updatedArray));
  };


  return (
    <InsertionList
      label="Lines"
      items={localLayers}
      onDrop={handleDrop}
      getLabel={edge => edge.data.label}
      renderItem={(edge, isDragging) =>
            <EdgeLayer
              keyboardKeys={keyboardKeys}
              edge={edge}
              isDragging={isDragging}
            />}
    />
  );
};

export default LayersPanel;
