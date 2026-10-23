import axios from "axios";
import { createContext, useEffect, useLayoutEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AnimationWrapper from "../common/page-animation";
import Loader from "../components/loader.component";
import { getDay } from "../common/date";
import BlogInteraction from "../components/blog-interaction.component";
import BlogPostCard from "../components/blog-post.component";
import BlogContent from "../components/blog-content.component";
import CommentsContainer, {
  fetchComments,
} from "../components/comments.component";
import PageNotFound from "./404.page";

export const blogStructure = {
  title: "",
  des: "",
  content: [],
  author: { personal_info: {} },
  banner: "",
  publishedAt: "",
};

export const BlogContext = createContext({});

const BLOG_CACHE_TTL = 10 * 60 * 1000;
const blogCache = new Map();

const getBlogCacheVersion = (blog) => {
  if (!blog) return null;
  const contentVersion = blog.contentUpdatedAt || blog.publishedAt;
  const contentVersionString = contentVersion ? new Date(contentVersion).toISOString() : "unknown";
  const activityVersion = blog.activityUpdatedAt
    ? new Date(blog.activityUpdatedAt).toISOString()
    : [
        blog.activity?.total_likes || 0,
        blog.activity?.total_comments || 0,
        blog.activity?.total_parent_comments || 0,
      ].join("-");
  return `${contentVersionString}:${activityVersion}`;
};

const readBlogCache = (blogId) => {
  const memoryEntry = blogCache.get(blogId);
  if (memoryEntry) return memoryEntry.blog?.draft ? null : memoryEntry;
  try {
    const storedEntry = sessionStorage.getItem(`blog-detail-v3-${blogId}`);
    const entry = storedEntry ? JSON.parse(storedEntry) : null;
    if (entry?.blog?.draft) {
      sessionStorage.removeItem(`blog-detail-v3-${blogId}`);
      return null;
    }
    if (entry?.blog) blogCache.set(blogId, entry);
    return entry;
  } catch {
    return null;
  }
};

const writeBlogCache = (blogId, entry) => {
  if (entry.blog?.draft) return;
  const sourceVersion = getBlogCacheVersion(entry.blog) || entry.sourceVersion || null;
  const cacheEntry = { ...entry, sourceVersion, cachedAt: Date.now() };
  blogCache.set(blogId, cacheEntry);
  try {
    sessionStorage.setItem(`blog-detail-v3-${blogId}`, JSON.stringify(cacheEntry));
  } catch {
    // Keep the in-memory blog cache when session storage is full or unavailable.
  }
};

const BlogPage = () => {
  let { blog_id } = useParams();

  const initialCache = readBlogCache(blog_id);
  const [blog, setBlog] = useState(() => initialCache?.blog || blogStructure);
  const [similarBlogs, setSimilarBlogs] = useState(() => initialCache?.similarBlogs || null);
  const [loading, setLoading] = useState(() => !initialCache?.blog);
  const [islikedByUser, setLikedByUser] = useState(false);
  const [likePending, setLikePending] = useState(false);
  const [commentsWrapper, setCommentsWrapper] = useState(false);
  const [totalParentCommentsLoaded, setTotalParentCommentsLoaded] = useState(0);
  const [notFound, setNotFound] = useState(false);

  let {
    title,
    content,
    banner,
    author: {
      personal_info: { fullname, username: author_username, profile_img },
    },
    publishedAt,
  } = blog;

  const updateBlog = (nextBlog) => {
    setBlog((currentBlog) => {
      const updatedBlog = typeof nextBlog === "function" ? nextBlog(currentBlog) : nextBlog;
      if (updatedBlog?._id) {
        const cached = readBlogCache(blog_id);
        writeBlogCache(blog_id, { ...cached, blog: updatedBlog, similarBlogs: cached?.similarBlogs || similarBlogs });
      }
      return updatedBlog;
    });
  };

  const fetchBlog = (isCurrent) => {
    axios
      .post(import.meta.env.VITE_SERVER_DOMAIN + "/get-blog", { blog_id })
      .then(async ({ data: { blog } }) => {
        if (!isCurrent()) return;
        if (!blog) {
          setNotFound(true);
          setLoading(false);
          return;
        }
        
        blog.comments = await fetchComments({
          blog_id: blog._id,
          setParentCommentCountFun: (updateCount) => {
            if (!isCurrent()) return;
            setTotalParentCommentsLoaded(
              typeof updateCount === "function" ? updateCount(0) : updateCount,
            );
          },
        });
        if (!isCurrent()) return;
        setBlog(blog);
        writeBlogCache(blog_id, { blog, similarBlogs });
        setLoading(false);

        axios
          .post(import.meta.env.VITE_SERVER_DOMAIN + "/search-blogs", {
            tag: blog.tags[0],
            limit: 6,
            eliminate_blog: blog_id,
          })
          .then(({ data }) => {
            if (!isCurrent()) return;
            setSimilarBlogs(data.blogs);
            const latestBlog = readBlogCache(blog_id)?.blog || blog;
            writeBlogCache(blog_id, { blog: latestBlog, similarBlogs: data.blogs });
          });
      })
      .catch((err) => {
        if (!isCurrent()) return;
        console.log(err);
        if (!readBlogCache(blog_id)?.blog) setNotFound(true);
        setLoading(false);
      });
  };

  useLayoutEffect(() => {
    let current = true;
    const cached = readBlogCache(blog_id);
    const hasCachedBlog = Boolean(cached?.blog);

    if (hasCachedBlog) {
      setBlog(cached.blog);
      setSimilarBlogs(cached.similarBlogs || null);
      setTotalParentCommentsLoaded(cached.blog.comments?.results?.length || 0);
      setLoading(false);
      setNotFound(false);
    } else {
      resetStates();
    }

    const cachedEntryExpired = hasCachedBlog && Date.now() - (cached.cachedAt || 0) >= BLOG_CACHE_TTL;
    if (!hasCachedBlog || cachedEntryExpired) {
      fetchBlog(() => current);
    } else {
      axios
        .post(import.meta.env.VITE_SERVER_DOMAIN + "/blog-version", { blog_id })
        .then(({ data }) => {
          if (current && data.version && data.version !== cached.sourceVersion) {
            fetchBlog(() => current);
          }
        })
        .catch((err) => console.log("Could not check for blog updates:", err.message));
    }

    return () => {
      current = false;
    };
  }, [blog_id]);

  // Lock body scroll when comments are open on mobile
  useEffect(() => {
    if (commentsWrapper) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }

    // Cleanup on unmount
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [commentsWrapper]);

  const resetStates = () => {
    setBlog(blogStructure);
    setSimilarBlogs(null);
    setLoading(true);
    setLikedByUser(false);
    setCommentsWrapper(false);
    setTotalParentCommentsLoaded(0);
    setNotFound(false);
  };

  return (
    <AnimationWrapper>
      {loading ? (
        <Loader />
      ) : notFound ? (
        <PageNotFound />
      ) : (
        <BlogContext.Provider
          value={{
            blog,
            setBlog: updateBlog,
            islikedByUser,
            setLikedByUser,
            likePending,
            setLikePending,
            commentsWrapper,
            setCommentsWrapper,
            totalParentCommentsLoaded,
            setTotalParentCommentsLoaded,
          }}
        >
          <CommentsContainer />

          <div className="max-w-[900px] center py-6 md:py-10 px-4 max-lg:px-[5vw]">
            <img src={banner} className="aspect-video rounded-lg" />

            <div className="mt-8 md:mt-12">
              <h2 className="text-2xl md:text-4xl">{title}</h2>

              <div className="flex max-sm:flex-col justify-between my-6 md:my-8">
                <div className="flex gap-3 md:gap-5 items-start">
                  <img
                    src={profile_img}
                    className="w-10 h-10 md:w-12 md:h-12 rounded-full"
                  />

                  <p className="capitalize text-sm md:text-base">
                    {fullname}
                    <br />@
                    <Link
                      to={`/user/${author_username}`}
                      className="underline lowercase"
                    >
                      {author_username}
                    </Link>
                  </p>
                </div>
                <p className="text-dark-grey opacity-75 text-sm md:text-base max-sm:mt-6 max-sm:ml-10 max-sm:pl-3">
                  Published on {getDay(publishedAt)}
                </p>
              </div>
            </div>

            <BlogInteraction />

            <div className="my-12 font-gelasio blog-page-content">
              {content[0].blocks.map((block, i) => {
                return (
                  <div key={i} className="my-4 md:my-8">
                    <BlogContent block={block} />
                  </div>
                );
              })}
            </div>

            <BlogInteraction />

            {similarBlogs != null && similarBlogs.length ? (
              <>
                <h1 className="text-2xl mt-14 mb-10 font-medium">
                  Similar Blogs
                </h1>

                {similarBlogs.map((blog, i) => {
                  let {
                    author: { personal_info },
                  } = blog;

                  return (
                    <AnimationWrapper
                      key={i}
                      transition={{ duration: 1, delay: i * 0.08 }}
                    >
                      <BlogPostCard content={blog} author={personal_info} />
                    </AnimationWrapper>
                  );
                })}
              </>
            ) : (
              " "
            )}
          </div>
        </BlogContext.Provider>
      )}
    </AnimationWrapper>
  );
};

export default BlogPage;
