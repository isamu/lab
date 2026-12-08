/** `parse` wrapped so each distinct text is parsed once; a text that throws is not kept and throws again next time. */
export const onceByText = <T>(parse: (text: string) => T): ((text: string) => T) => {
  const parsed = new Map<string, { readonly value: T }>();
  return (text) => {
    const known = parsed.get(text);
    if (known !== undefined) return known.value;
    const value = parse(text);
    parsed.set(text, { value });
    return value;
  };
};
