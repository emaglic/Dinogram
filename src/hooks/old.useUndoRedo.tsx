import { useState, useEffect, useRef, useCallback } from "react";

const useUndoRedo = <T,>(initialValue: T, limit = 10) => {
  const [history, setHistory] = useState([initialValue]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const inputRef = useRef(null);

  const set = (value: T) => {
    let newHistory = history.slice(0, currentIndex + 1);
    newHistory.push(value);

    if (newHistory.length > limit) {
      newHistory = newHistory.slice(newHistory.length - limit);
    }

    setHistory(newHistory);
    setCurrentIndex(newHistory.length - 1);
  };

  const undo = useCallback(() => {
    setCurrentIndex((currentIndex) => Math.max(currentIndex - 1, 0));
  }, []);

  const redo = useCallback(() => {
    setCurrentIndex((currentIndex) =>
      Math.min(currentIndex + 1, history.length - 1)
    );
  }, [history.length]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (inputRef.current !== document.activeElement) {
        if (event.ctrlKey && event.key === "z") {
          event.preventDefault();
          undo();
        } else if (event.ctrlKey && event.key === "y") {
          event.preventDefault();
          redo();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [redo, undo]);

  return [history[currentIndex], set, undo, redo, inputRef];
};

export default useUndoRedo;

// const [value, setValue, undo, redo, inputRef] = useUndoRedo(initialValue);
