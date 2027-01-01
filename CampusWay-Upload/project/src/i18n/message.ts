export type MessageParams = Record<string, string | number | MessageDescriptor>;

export interface MessageDescriptor {
  key: string;
  params?: MessageParams;
}
