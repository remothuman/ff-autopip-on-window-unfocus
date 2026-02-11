const params = new URLSearchParams(window.location.search);
const sourceTitle = params.get("title");

if (typeof sourceTitle === "string") {
  document.title = sourceTitle;
}
