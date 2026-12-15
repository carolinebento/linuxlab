export async function api(path, data, method) {
  const form = data instanceof FormData;
  const r = await fetch("/api/" + path, {
    method: method || (data ? "POST" : "GET"),
    headers: form ? {} : { "Content-Type": "application/json" },
    body: form ? data : JSON.stringify(data),
  });
  if (!r.ok) throw Error(await r.text());
  return r.json();
}
