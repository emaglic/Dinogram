import { useState, useMemo, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Box } from "@mui/material";
import Styles from "./index.style";
import { selectEdges, updateEdgeOrder } from "@/state/Chart/chartSlice";
import { DragAndDrop, DragAndDropItem } from "@/components/DragAndDrop";
import EdgeLayer from "./EdgeLayer";
import { selectKeyboardKeys } from "@/state/Settings/settingsSlice";
import { ChartEdge } from "@/types/chart/edges";

const LayersPanel = () => {
  const keyboardKeys = useSelector(selectKeyboardKeys);
  const styles = Styles();
  const dispatch = useDispatch();
  const edges = useSelector(selectEdges);
  const localLayers = useMemo(() => [...edges].reverse(), [edges]);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragEnd = (array: ChartEdge[]) => {
    setIsDragging(false);
    const updatedArray = [...array].reverse().map((item, index) => {
      return { ...item, data: { ...item.data, zIndex: index } };
    });

    dispatch(updateEdgeOrder(updatedArray));
  };


  return (
    <DragAndDrop
      items={localLayers}
      handleDragEnd={handleDragEnd}
      hoistDraggingState={setIsDragging}
    >
      <Box ref={containerRef} sx={styles.container}>
        {localLayers.map((edge) => (
          <DragAndDropItem key={edge.id} id={edge.id}>
            <EdgeLayer
              keyboardKeys={keyboardKeys}
              edge={edge}
              isDragging={isDragging}
            />
          </DragAndDropItem>
        ))}
      </Box>
    </DragAndDrop>
  );
};

export default LayersPanel;
