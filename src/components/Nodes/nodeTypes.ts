import RichText from "./RichText";
import Web from "./Web";
import Shape from "./Shape";
import Text from "./Text";
import Image from "./Image";
import Video from "./Video";
import Code from "./Code";
import Drawing from "./Drawing";
import Group from "./Group";

export const nodeTypes = {
  web: Web,
  richText: RichText,
  shape: Shape,
  text: Text,
  image: Image,
  video: Video,
  code: Code,
  drawing: Drawing,
  group: Group,
};
