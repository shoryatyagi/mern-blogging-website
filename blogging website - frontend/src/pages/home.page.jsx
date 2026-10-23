import axios from "axios";
import AnimationWrapper from "../common/page-animation";
import InPageNavigation from "../components/inpage-navigation.component";
import { useEffect, useState, useRef, useCallback, useLayoutEffect } from "react";
import Loader from "../components/loader.component";
import BlogPostCard from "../components/blog-post.component";
import MinimalBlogPost from "../components/nobanner-blog-post.component";
import { activeTabRef } from "../components/inpage-navigation.component";
import NoDataMessage from "../components/nodata.component";
import { filterPaginationData } from "../common/filter-pagination-data";

const FEED_CACHE_TTL = 10 * 60 * 1000;
const feedCache = new Map();
let trendingCache = { data: null, updatedAt: 0 };
const readSessionValue = (key, fallback) => {
  try {
    const value = sessionStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};
let lastFeedPageState = readSessionValue("blog-home-feed-state", "home");
let lastHomeScrollY = readSessionValue("blog-home-scroll-y", 0);

const readFeedCache = (key) => {
  const fromSession = readSessionValue(`blog-home-feed-${key}`, null);
  if (fromSession?.blogs) {
    feedCache.set(key, fromSession);
    return fromSession;
  }
  return feedCache.get(key) || null;
};
const isFresh = (entry) => entry && Date.now() - entry.updatedAt < FEED_CACHE_TTL;
const readTrendingCache = () => {
  const persisted = readSessionValue("blog-home-trending", null);
  if (persisted?.data) {
    trendingCache = persisted;
    return persisted;
  }
  return trendingCache;
};
const writeFeedCache = (key, blogs) => {
  const entry = { blogs, updatedAt: Date.now() };
  feedCache.set(key, entry);
  try {
    sessionStorage.setItem(`blog-home-feed-${key}`, JSON.stringify(entry));
  } catch {
    // Keep the in-memory cache when browser storage is unavailable or full.
  }
};

const HomePage = () => {
  const initialFeed = readFeedCache(lastFeedPageState);
  const [hadCachedFeedOnEntry] = useState(() => Boolean(initialFeed));
  let [blogs, setBlog] = useState(() => initialFeed?.blogs || null);
  let [trendingBlogs, setTrendingBlog] = useState(() =>
    isFresh(readTrendingCache()) ? readTrendingCache().data : null,
  );
  let [pageState, setPageState] = useState(lastFeedPageState);
  let [isLoadingMore, setIsLoadingMore] = useState(false);
  let [isRefreshing, setIsRefreshing] = useState(false);

  // Refs for infinite scroll
  const observerRef = useRef();
  const lastBlogRef = useRef();

  let categories = [
    "programming",
    "education",
    "health",
    "news",
    "entertainment",
    "food",
    "business",
    "social media",
    "travel",
  ];

  const fetchLatestBlogs = ({ page = 1 }) => {
    axios
      .post(import.meta.env.VITE_SERVER_DOMAIN + "/latest-blogs", { page })
      .then(async ({ data }) => {
        let formatedData = await filterPaginationData({
          create_new_arr: page === 1,
          state: blogs,
          data: data.blogs,
          page,
          countRoute: "/all-latest-blogs-count",
        });

        setBlog(formatedData);
        if (formatedData) writeFeedCache(pageState, formatedData);
        setIsLoadingMore(false);
      })
      .catch((err) => {
        console.log(err);
        setIsLoadingMore(false);
      });
  };

  const fetchBlogsByCategory = ({ page = 1 }) => {
    axios
      .post(import.meta.env.VITE_SERVER_DOMAIN + "/search-blogs", {
        tag: pageState,
        page,
      })
      .then(async ({ data }) => {
        let formatedData = await filterPaginationData({
          create_new_arr: page === 1,
          state: blogs,
          data: data.blogs,
          page,
          countRoute: "/search-blogs-count",
          data_to_send: { tag: pageState },
        });

        setBlog(formatedData);
        if (formatedData) writeFeedCache(pageState, formatedData);
        setIsLoadingMore(false);
      })
      .catch((err) => {
        console.log(err);
        setIsLoadingMore(false);
      });
  };

  const fetchTrendingBlogs = () => {
    axios
      .get(import.meta.env.VITE_SERVER_DOMAIN + "/trending-blogs")
      .then(({ data }) => {
        setTrendingBlog(data.blogs);
        trendingCache = { data: data.blogs, updatedAt: Date.now() };
        try {
          sessionStorage.setItem("blog-home-trending", JSON.stringify(trendingCache));
        } catch {
          // The network cache remains available if session storage is full.
        }
      })
      .catch((err) => {
        console.log(err);
      });
  };

  // Pull to refresh - refresh all content
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    setBlog(null);
    setTrendingBlog(null);

    try {
      // Fetch fresh data
      const [latestRes, trendingRes] = await Promise.all([
        axios.post(
          import.meta.env.VITE_SERVER_DOMAIN +
            (pageState === "home" ? "/latest-blogs" : "/search-blogs"),
          pageState === "home" ? { page: 1 } : { tag: pageState, page: 1 },
        ),
        axios.get(import.meta.env.VITE_SERVER_DOMAIN + "/trending-blogs"),
      ]);

      const countRoute =
        pageState === "home"
          ? "/all-latest-blogs-count"
          : "/search-blogs-count";
      const data_to_send = pageState === "home" ? {} : { tag: pageState };

      const formatedData = await filterPaginationData({
        state: null,
        data: latestRes.data.blogs,
        page: 1,
        countRoute,
        data_to_send,
        create_new_arr: true,
      });

      setBlog(formatedData);
      setTrendingBlog(trendingRes.data.blogs);
      writeFeedCache(pageState, formatedData);
      trendingCache = { data: trendingRes.data.blogs, updatedAt: Date.now() };
      try {
        sessionStorage.setItem("blog-home-trending", JSON.stringify(trendingCache));
      } catch {
        // The feed still works when browser storage is unavailable.
      }
    } catch (err) {
      console.log(err);
    } finally {
      setIsRefreshing(false);
    }
  }, [pageState]);

  // Infinite scroll - load more when last item is visible
  const loadMoreBlogs = useCallback(() => {
    if (!blogs || isLoadingMore) return;
    if (blogs.totalDocs <= blogs.results.length) return;

    setIsLoadingMore(true);
    const nextPage = blogs.page + 1;

    if (pageState === "home") {
      fetchLatestBlogs({ page: nextPage });
    } else {
      fetchBlogsByCategory({ page: nextPage });
    }
  }, [blogs, isLoadingMore, pageState]);

  // Intersection Observer for infinite scroll
  useEffect(() => {
    if (isLoadingMore) return;

    if (observerRef.current) observerRef.current.disconnect();

    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (
          entries[0].isIntersecting &&
          blogs &&
          blogs.totalDocs > blogs.results.length
        ) {
          loadMoreBlogs();
        }
      },
      { threshold: 0.1, rootMargin: "100px" },
    );

    if (lastBlogRef.current) {
      observerRef.current.observe(lastBlogRef.current);
    }

    return () => {
      if (observerRef.current) observerRef.current.disconnect();
    };
  }, [blogs, isLoadingMore, loadMoreBlogs]);

  const loadBlogByCategory = (e) => {
    let category = e.target.innerText.toLowerCase();

    setBlog(null);

    if (pageState == category) {
      setPageState("home");
      return;
    }

    setPageState(category);
  };

  useEffect(() => {
    lastFeedPageState = pageState;
    try {
      sessionStorage.setItem("blog-home-feed-state", JSON.stringify(pageState));
    } catch {
      // Keep the current feed state in memory when browser storage is unavailable.
    }
    activeTabRef.current.click();

    const cachedFeed = readFeedCache(pageState);
    if (cachedFeed) setBlog(cachedFeed.blogs);
    if (!isFresh(cachedFeed)) {
      if (pageState == "home") {
        fetchLatestBlogs({ page: 1 });
      } else {
        fetchBlogsByCategory({ page: 1 });
      }
    }

    const cachedTrending = readTrendingCache();
    if (!isFresh(cachedTrending)) {
      fetchTrendingBlogs();
    } else {
      setTrendingBlog(cachedTrending.data);
    }
  }, [pageState]);

  useEffect(() => {
    const saveScrollPosition = () => {
      lastHomeScrollY = window.scrollY;
      try {
        sessionStorage.setItem("blog-home-scroll-y", JSON.stringify(lastHomeScrollY));
      } catch {
        // Scroll restoration still works for this page visit using the in-memory value.
      }
    };
    window.addEventListener("scroll", saveScrollPosition, { passive: true });
    return () => {
      lastFeedPageState = pageState;
      window.removeEventListener("scroll", saveScrollPosition);
    };
  }, [pageState]);

  const hasRestoredScroll = useRef(false);
  useLayoutEffect(() => {
    if (!hasRestoredScroll.current && blogs && hadCachedFeedOnEntry) {
      window.scrollTo(0, lastHomeScrollY);
      hasRestoredScroll.current = true;
    }
  }, [blogs, hadCachedFeedOnEntry]);

  return (
    <AnimationWrapper>
      <section className="h-cover flex justify-center gap-10">
        {/* latest blogs */}
        <div className="w-full px-4 md:px-0">
          {/* Pull to refresh button */}
          <div className="flex justify-center mb-4">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="flex items-center gap-2 px-4 py-2 text-dark-grey hover:bg-grey/30 rounded-full transition-all duration-200 disabled:opacity-50"
            >
              <i
                className={`fi fi-rr-refresh ${isRefreshing ? "animate-spin" : ""}`}
              ></i>
              {isRefreshing ? "Refreshing..." : "Refresh Feed"}
            </button>
          </div>

          <InPageNavigation
            routes={[pageState, "trending blogs"]}
            defaultHidden={["trending blogs"]}
          >
            <>
              {/* Refreshing indicator */}
              {isRefreshing && (
                <div className="flex justify-center py-4">
                  <div className="animate-pulse text-dark-grey">
                    Loading fresh content...
                  </div>
                </div>
              )}

              {blogs == null ? (
                <Loader />
              ) : blogs.results.length ? (
                <>
                  {blogs.results.map((blog, i) => {
                    const isLastBlog = i === blogs.results.length - 1;
                    return (
                      <div
                        key={blog.blog_id || i}
                        ref={isLastBlog ? lastBlogRef : null}
                      >
                        <AnimationWrapper
                          transition={{
                            duration: 0.5,
                            delay: i < 5 ? i * 0.1 : 0,
                          }}
                        >
                          <BlogPostCard
                            content={blog}
                            author={blog.author.personal_info}
                          />
                        </AnimationWrapper>
                      </div>
                    );
                  })}

                  {/* Loading more indicator */}
                  {isLoadingMore && (
                    <div className="flex justify-center py-6">
                      <Loader />
                    </div>
                  )}

                  {/* End of feed message */}
                  {blogs.totalDocs <= blogs.results.length &&
                    blogs.results.length > 0 && (
                      <div className="text-center py-6 text-dark-grey">
                        <p>You've reached the end! 🎉</p>
                        <button
                          onClick={handleRefresh}
                          className="mt-2 text-black hover:underline"
                        >
                          Refresh to see new posts
                        </button>
                      </div>
                    )}
                </>
              ) : (
                <NoDataMessage message="No blogs published" />
              )}
            </>

            {trendingBlogs == null ? (
              <Loader />
            ) : trendingBlogs.length ? (
              trendingBlogs.map((blog, i) => {
                return (
                  <AnimationWrapper
                    transition={{ duration: 1, delay: i * 0.1 }}
                    key={i}
                  >
                    <MinimalBlogPost blog={blog} index={i} />
                  </AnimationWrapper>
                );
              })
            ) : (
              <NoDataMessage message="No trending blogs" />
            )}
          </InPageNavigation>
        </div>

        {/* filters and trending blogs */}
        <div className="min-w-[40%] lg:min-w-[400px] max-w-min border-1 border-grey pl-8 pt-3 max-md:hidden">
          <div className="flex flex-col gap-10">
            <div>
              <h1 className="font-medium text-xl mb-8">
                Stories from all interests
              </h1>

              <div className="flex gap-3 flex-wrap">
                {categories.map((category, i) => {
                  return (
                    <button
                      onClick={loadBlogByCategory}
                      className={
                        "tag " +
                        (pageState == category ? " bg-black text-white " : " ")
                      }
                      key={i}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h1 className="font-medium text-xl mb-8">
                Trending <i className="fi fi-rr-arrow-trend-up"></i>
              </h1>

              {trendingBlogs == null ? (
                <Loader />
              ) : trendingBlogs.length ? (
                trendingBlogs.map((blog, i) => {
                  return (
                    <AnimationWrapper
                      transition={{ duration: 1, delay: i * 0.1 }}
                      key={i}
                    >
                      <MinimalBlogPost blog={blog} index={i} />
                    </AnimationWrapper>
                  );
                })
              ) : (
                <NoDataMessage message="No trending blogs" />
              )}
            </div>
          </div>
        </div>
      </section>
    </AnimationWrapper>
  );
};

export default HomePage;
