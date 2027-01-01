// Keep the relay prefix when converting a catalog or generation URL to the worker base.
export function imageBase(input: string) {
  const value = input.trim().replace(/\/+$/, "");
  const match = value.match(/^(https:\/\/[a-z0-9.-]+(?::[0-9]+)?)(.*)$/i);
  if (!match) return value;
  const [, origin, path] = match;
  const prefix = path.replace(/\/v1(?:\/(?:models|images(?:\/(?:generations|edits)(?:\/async)?)?|chat\/completions))?$/, "");
  return origin.toLowerCase() + prefix + "/v1/images";
}
