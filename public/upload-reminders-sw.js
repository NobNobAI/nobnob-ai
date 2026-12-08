self.addEventListener("push", (event) => {
  let data;
  try {
    data = event.data?.json();
  } catch {
    return;
  }
  if (!data || !/^[a-f0-9-]{36}$/i.test(data.postId ?? "")) return;
  event.waitUntil(self.registration.showNotification(data.title, {
    body: data.body,
    icon: "/nobnob-mark.svg",
    tag: data.tag,
    data: { postId: data.postId },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const postId = event.notification.data?.postId;
  if (!/^[a-f0-9-]{36}$/i.test(postId ?? "")) return;
  const url = new URL("/dashboard/posts/" + postId, self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window" }).then((windows) => {
    const existing = windows.find((client) => client.url === url);
    return existing ? existing.focus() : self.clients.openWindow(url);
  }));
});
