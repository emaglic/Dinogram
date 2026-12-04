import TextSizeControl from "@/components/Form/TextSizeControl";
import { rankWith, scopeEndsWith, or } from "@jsonforms/core";
import MediaSourceControl from '@/components/Form/MediaSourceControl';
import ColorPickerControl from "@/components/Form/ColorPickerControl";
import CustomSelectControl from "@/components/Form/CustomSelectControl";
import CustomTextFieldControl from "@/components/Form/CustomTextFieldControl";
import HeaderRenderer from "@/components/Form/HeaderRenderer";
import { colorPickerControlTester, CustomSelectTester, CustomTextFieldTester, headerTester } from "./testers";
import {
  materialRenderers,
  materialCells as _materialCells,
} from "@jsonforms/material-renderers";

export const renderers = [
  ...materialRenderers,
  {renderer:MediaSourceControl, tester:rankWith(20,or(scopeEndsWith('/image/properties/src'),scopeEndsWith('/video/properties/src')))},
  {renderer:TextSizeControl, tester:rankWith(20,scopeEndsWith("/text/properties/size"))},
  { renderer: HeaderRenderer, tester: headerTester },
  { renderer: ColorPickerControl, tester: colorPickerControlTester },
  { renderer: CustomTextFieldControl, tester: CustomTextFieldTester },
  { renderer: CustomSelectControl, tester: CustomSelectTester },
];

export const materialCells = _materialCells;
