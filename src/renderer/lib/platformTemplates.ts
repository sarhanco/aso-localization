export interface FieldTemplate {
  field_type: string
  key: string
  max_length: number
}

export const APPLE_FIELDS: FieldTemplate[] = [
  { field_type: 'app_name', key: 'App Name', max_length: 30 },
  { field_type: 'subtitle', key: 'Subtitle', max_length: 30 },
  { field_type: 'description', key: 'Description', max_length: 4000 },
  { field_type: 'promotional_text', key: 'Promotional Text', max_length: 170 },
]

export const GOOGLE_FIELDS: FieldTemplate[] = [
  { field_type: 'app_name', key: 'App Name', max_length: 30 },
  { field_type: 'short_description', key: 'Short Description', max_length: 80 },
  { field_type: 'description', key: 'Description', max_length: 4000 },
]

export const FIELD_TYPE_LABELS: Record<string, string> = {
  app_name: 'App Name',
  subtitle: 'Subtitle',
  short_description: 'Short Description',
  description: 'Description',
  promotional_text: 'Promotional Text',
  custom: 'Custom',
}
