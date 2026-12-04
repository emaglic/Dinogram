import { useJsonForms, withJsonFormsControlProps } from '@jsonforms/react';
import type { ControlProps } from '@jsonforms/core';
import type { ChartNode } from '@/types/chart/nodes';
import MediaProperties from '@/components/ProjectFiles/MediaProperties';
import { useSelector } from 'react-redux';
import { selectProject } from '@/state/Project/projectSlice';

const MediaSourceControl = ({ enabled }: ControlProps) => {
  const { core } = useJsonForms();
  const projectId = useSelector(selectProject).id;
  const node = core?.data as ChartNode | undefined;
  if (!node || (node.type !== 'image' && node.type !== 'video')) return null;
  return <MediaProperties key={`${projectId}:${node.id}`} node={node} enabled={enabled} />;
};
const ConnectedMediaSourceControl = withJsonFormsControlProps(MediaSourceControl);
export default ConnectedMediaSourceControl;
