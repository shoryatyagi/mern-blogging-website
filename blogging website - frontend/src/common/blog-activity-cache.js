const matchesBlog = (blog, blogId) =>
  blog?.blog_id === blogId || String(blog?._id || "") === String(blogId);

const applyActivity = (blog, blogId, activity) => {
  if (!matchesBlog(blog, blogId)) return blog;
  const { activityUpdatedAt, ...activityCounts } = activity;
  return {
    ...blog,
    activity: { ...blog.activity, ...activityCounts },
    ...(activityUpdatedAt ? { activityUpdatedAt } : {}),
  };
};

export const updateCachedBlogActivity = (blogId, activity) => {
  try {
    for (let index = 0; index < sessionStorage.length; index += 1) {
      const key = sessionStorage.key(index);
      if (!key) continue;

      if (key.startsWith("blog-home-feed-")) {
        const entry = JSON.parse(sessionStorage.getItem(key));
        if (entry?.blogs?.results) {
          entry.blogs.results = entry.blogs.results.map((blog) =>
            applyActivity(blog, blogId, activity),
          );
          sessionStorage.setItem(key, JSON.stringify(entry));
        }
      } else if (key === "blog-home-trending") {
        const entry = JSON.parse(sessionStorage.getItem(key));
        if (Array.isArray(entry?.data)) {
          entry.data = entry.data.map((blog) => applyActivity(blog, blogId, activity));
          sessionStorage.setItem(key, JSON.stringify(entry));
        }
      } else if (key === `blog-detail-v3-${blogId}`) {
        const entry = JSON.parse(sessionStorage.getItem(key));
        if (entry?.blog && matchesBlog(entry.blog, blogId)) {
          entry.blog = applyActivity(entry.blog, blogId, activity);
          sessionStorage.setItem(key, JSON.stringify(entry));
        }
      }
    }
  } catch {
    // Rendering and the in-memory blog state continue if session storage is unavailable.
  }
};
