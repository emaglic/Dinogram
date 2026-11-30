import {
  KeyboardKeyValue,
  KeyboardKeysType,
  setKeyboardKeys,
} from "@/state/Settings/settingsSlice";
import { useEffect, useState, useCallback } from "react";
import { useDispatch } from "react-redux";

// Handles keyboard events and updates the Redux store with the current state of modifier keys.
// 0 = key not pressed, 1 = key pressed, 2 = key held down.
const useKeyboard = () => {
  const dispatch = useDispatch();
  const [keys, setKeys] = useState<KeyboardKeysType>({
    alt: 0,
    ctrl: 0,
    shift: 0,
    delete: 0,
    z: 0,
    c: 0,
    v: 0,
  });

  const getKeyboardKey = (code: string): keyof KeyboardKeysType | null => {
    switch (code) {
      case "AltLeft":
      case "AltRight":
        return "alt";
      case "ControlLeft":
      case "ControlRight":
        return "ctrl";
      case "ShiftLeft":
      case "ShiftRight":
        return "shift";
      case "Delete":
        return "delete";
      case "KeyZ":
        return "z";
      case "KeyC":
        return "c";
      case "KeyV":
        return "v";
      default:
        return null;
    }
  };

  const updateKeyState = useCallback((code: string, value: KeyboardKeyValue) => {
    const key = getKeyboardKey(code);
    if (!key) return;

    setKeys((prev) => {
      // Only update if the value actually changes
      if (prev[key] === value) {
        return prev;
      }
      return { ...prev, [key]: value };
    });
  }, []);

  // Dispatch updated keys state whenever it changes.
  useEffect(() => {
    dispatch(setKeyboardKeys(keys));
  }, [keys, dispatch]);

  useEffect(() => {
    const handleKeyDown = (evt: KeyboardEvent) => {
      const value = evt.repeat ? 2 : 1;
      updateKeyState(evt.code, value);
    };

    const handleKeyUp = (evt: KeyboardEvent) => {
      updateKeyState(evt.code, 0);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [updateKeyState]);

  return keys;
};

export default useKeyboard;
