# The blog

Each post is a folder here with a `post.md` and its pictures. marblehorde.app/blog is made from them on every merge to `main`: the timeline, the list at the side, the page of each post, the feed and the link on the front page. **This repo is public, so a post can be read by anyone as soon as it is pushed, even before it is merged.** Drafts stay elsewhere until Ben has approved them.

`blog/day-one/post.md` becomes marblehorde.app/blog/day-one/. Never rename a folder once it is published: links to it would break.

```markdown
---
title: "Day one: a marble at 2:22, a boss at 4:17"
date: 2026-12-24
published: 2026-12-30
summary: From an empty project to a dungeon with bosses in eight hours.
picture: marble.webp
pictureAlt: A plain green marble on a grey floor
---

The text, in Markdown.
```

| | |
|---|---|
| `title`, `summary` | Needed. The summary is on the timeline, in search results and when someone shares the post |
| `date` | Needed. The day the post is about, which decides its place on the timeline and in the list at the side, the newest first. Two about the same day? Add a time: `2026-12-25 08:50` |
| `published` | The day it went online, for the feed. Without it, `date` |
| `picture`, `pictureAlt` | The picture at the top and on the timeline, and what you see on it |

**In the text:** `##` and `###` headings (the `##` ones are listed at the side), **bold**, *italics*, links, lists, quotes, `code` and `---`. A picture or video goes on a line of its own, `![what you see](jump.mp4)`, with the file in the post's folder: `.webp`, `.png` or `.mp4`, at most 8 MB. Link to another post with `[words](../its-folder/)`. No tables, no lists within lists and no HTML. If something is wrong, the build says what and where, and nothing is published.

**To look at it:** `just site`, or `BLOG_DIR=/path/to/drafts just site` for drafts kept outside the repo.
