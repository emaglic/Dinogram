import {
  Box, InputAdornment,
  InputLabel,
  OutlinedInput,
  Typography
} from "@mui/material";
import { useEffect, useState, useId } from "react";
import shapeMap from "@/map/shape-map";
import useDebounce from "@/hooks/useDebounce";

import { UpdateType } from "../updateType";

type InputAdornmentType =
  | {
      type: "text" | "icon";
      value: string;
    }
  | undefined;

export interface CustomTextFieldProps {
  value: string | number;
  updateValue: (value: string | number) => void;
  label?: string;
  placeholder?: string;
  type: "text" | "number" | "integer";
  updateType: UpdateType;
  options?: {
    multiline?: boolean;
    startAdornment?: InputAdornmentType;
    endAdornment?: InputAdornmentType;
    placeholder?: string;
    margin?: string;
  };
}

const getInputAdornment = (
  adornmentProps: InputAdornmentType,
  position: "start" | "end"
) => {
  if (!adornmentProps) return undefined;
  const { type, value } = adornmentProps;
  let Content: React.ReactNode;
  if (type === "icon") {
    const Icon = shapeMap[value].icon;
    Content = <Icon />;
  } else {
    Content = <Typography>{value}</Typography>;
  }
  return Content ? (
    <InputAdornment position={position}>{Content}</InputAdornment>
  ) : undefined;
};

const CustomTextField = ({
  label,
  value,
  updateValue,
  type,
  options,
}: CustomTextFieldProps) => {
  const fieldId = useId();
  const [inputValue, setInputValue] = useState(value);
  const debounceValue = useDebounce(inputValue);
  const startAdornment = getInputAdornment(options?.startAdornment, "start");
  const endAdornment = getInputAdornment(options?.endAdornment, "end");
  const [isFocused, setIsFocused] = useState(false);

  const componentType =
    type === "number" || type === "integer" ? "number" : "text";

  if (!isFocused && !Object.is(inputValue, value)) {
    setInputValue(value);
  }

  const handleUpdateValue = (newValue: string | number) => {
    updateValue(componentType === "number" ? parseFloat(String(newValue)) : newValue);
  };

  useEffect(() => {
    const nextValue = componentType === "number" ? parseFloat(String(debounceValue)) : debounceValue;
    if (isFocused && !Object.is(nextValue, value) && Object.is(debounceValue, inputValue)) {
      updateValue(nextValue);
    }
  }, [debounceValue, inputValue, value, isFocused, updateValue, componentType]);

  return (
    <Box
      sx={{
        width: "100%",
        margin: options?.margin || "0 0 0.5rem 0",
      }}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
    >
      <InputLabel htmlFor={fieldId} sx={{ fontSize: "0.875rem" }}>
        {label}
      </InputLabel>
      <OutlinedInput
        id={fieldId}
        inputProps={{'aria-label':label || options?.startAdornment?.value}}
        multiline={options?.multiline || false}
        maxRows={8}
        minRows={2}
        fullWidth
        size="small"
        value={inputValue}
        startAdornment={startAdornment}
        endAdornment={endAdornment}
        type={componentType}
        onBlur={(evt) => {
          handleUpdateValue(evt.target.value);
        }}
        onChange={(evt) => {
          setInputValue(evt.target.value);
        }}
        placeholder={options?.placeholder || ""}
      />
    </Box>
  );
};

export default CustomTextField;
