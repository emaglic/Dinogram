import {
  Box, InputLabel,
  ListItemIcon, MenuItem, Select
} from "@mui/material";

import { UpdateType } from "../updateType";

export interface CustomTextFieldProps {
  value: string | number;
  updateValue: (value: string | number) => void;
  label?: string;
  type?: "text" | "number" | "integer";
  updateType?: UpdateType;
  uiSchemaOptions?: { margin?: string };
  schemaOptions?: { defaultValue?: string | number };
  selectOptions: { value: string | number; label: string; startIcon?: React.ElementType; endIcon?: React.ElementType }[];
}

const CustomTextField = ({
  label,
  value,
  updateValue,
  selectOptions,
  uiSchemaOptions,
  schemaOptions,
}: CustomTextFieldProps) => {
  const inputValue = value ?? schemaOptions?.defaultValue ?? "";

  return (
    <Box
      sx={{
        width: "100%",
        margin: uiSchemaOptions?.margin || "0 0 0.5rem 0",
      }}
    >
      <InputLabel htmlFor="custom-text-field" sx={{ fontSize: "0.875rem" }}>
        {label}
      </InputLabel>
      <Select
        labelId="demo-simple-select-label"
        id="demo-simple-select"
        fullWidth
        size="small"
        value={inputValue}
        sx={{
          "& .MuiSelect-select": {
            display: "grid",
            gridTemplateColumns: "24px 1fr",
            gap: "1rem",
            alignItems: "center",
          },
        }}
        onChange={(evt) => {
          updateValue(evt.target.value);
        }}
      >
        {selectOptions.map((opt) => (
          <MenuItem
            key={opt.value}
            sx={{ display: "flex", alignItems: "center" }}
            value={opt.value}
          >
            {opt.startIcon ? (
              <ListItemIcon>
                <opt.startIcon />
              </ListItemIcon>
            ) : null}

            {opt.label}
            {opt.endIcon ? (
              <ListItemIcon>
                <opt.endIcon />
              </ListItemIcon>
            ) : null}
          </MenuItem>
        ))}
      </Select>

    </Box>
  );
};

export default CustomTextField;
