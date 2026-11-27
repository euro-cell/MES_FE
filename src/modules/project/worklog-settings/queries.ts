import { useQuery } from '@tanstack/react-query';
import {
  getFieldGroups,
  getFields,
  getMappings,
  getProcesses,
  getTemplatePreview,
  getTemplates,
} from '../../../api/project/worklogSettings';

export const worklogSettingsKeys = {
  processes: ['worklogSettings', 'processes'] as const,
  fields: (code: string) => ['worklogSettings', 'fields', code] as const,
  groups: (code: string) => ['worklogSettings', 'groups', code] as const,
  templates: (code: string) => ['worklogSettings', 'templates', code] as const,
  preview: (id: number) => ['worklogSettings', 'preview', id] as const,
  mappings: (id: number) => ['worklogSettings', 'mappings', id] as const,
};

export const useWorklogProcesses = () => useQuery({ queryKey: worklogSettingsKeys.processes, queryFn: getProcesses });

export const useWorklogFields = (code: string) =>
  useQuery({ queryKey: worklogSettingsKeys.fields(code), queryFn: () => getFields(code) });

export const useWorklogFieldGroups = (code: string) =>
  useQuery({ queryKey: worklogSettingsKeys.groups(code), queryFn: () => getFieldGroups(code) });

export const useWorklogTemplates = (code: string) =>
  useQuery({ queryKey: worklogSettingsKeys.templates(code), queryFn: () => getTemplates(code) });

export const useTemplatePreview = (id: number) =>
  useQuery({ queryKey: worklogSettingsKeys.preview(id), queryFn: () => getTemplatePreview(id) });

export const useTemplateMappings = (id: number) =>
  useQuery({ queryKey: worklogSettingsKeys.mappings(id), queryFn: () => getMappings(id) });
