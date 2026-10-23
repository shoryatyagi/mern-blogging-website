import { useContext, useEffect } from "react";
import { BlogContext } from "../pages/blog.page";
import { Link } from "react-router-dom";
import { UserContext } from "../App";
import { toast } from "react-hot-toast";
import axios from "axios";
import { updateCachedBlogActivity } from "../common/blog-activity-cache";

const BlogInteraction = () => {
  let {
    blog,
    blog: {
      _id,
      title,
      blog_id,
      activity: { total_likes, total_comments },
      author: {
        personal_info: { username: author_username },
      },
    },
    setBlog,
    islikedByUser,
    setLikedByUser,
    likePending,
    setLikePending,
    setCommentsWrapper,
  } = useContext(BlogContext);

  let {
    userAuth: { username, access_token },
  } = useContext(UserContext);

  useEffect(() => {
    if (access_token) {
      let isCurrent = true;
      //make req to server to get like info
      axios
        .post(
          import.meta.env.VITE_SERVER_DOMAIN + "/isliked-by-user",
          { _id },
          {
            headers: {
              Authorization: `Bearer ${access_token}`,
            },
          }
        )
        .then(({ data: { result } }) => {
          if (isCurrent) setLikedByUser(Boolean(result));
        })
        .catch((err) => {
          console.log(err);
        });
      return () => {
        isCurrent = false;
      };
    }
    setLikedByUser(false);
  }, [access_token, _id, setLikedByUser]);

  const handleLike = async () => {
    if (access_token) {
      if (likePending) return;
      const wasLiked = islikedByUser;
      const nextLiked = !wasLiked;
      setLikePending(true);
      setLikedByUser(nextLiked);
      setBlog((currentBlog) => ({
        ...currentBlog,
        activity: {
          ...currentBlog.activity,
          total_likes: Math.max(0, (currentBlog.activity?.total_likes || 0) + (nextLiked ? 1 : -1)),
        },
      }));

      try {
        const { data } = await axios.post(
          import.meta.env.VITE_SERVER_DOMAIN + "/like-blog",
          { _id, islikedByUser: wasLiked },
          {
            headers: {
              Authorization: `Bearer ${access_token}`,
            },
          }
        );
        setLikedByUser(Boolean(data.liked_by_user));
        const authoritativeActivity = {
          total_likes: data.total_likes,
          activityUpdatedAt: data.activityUpdatedAt,
        };
        setBlog((currentBlog) => ({
          ...currentBlog,
          activity: { ...currentBlog.activity, total_likes: data.total_likes },
          activityUpdatedAt: data.activityUpdatedAt,
        }));
        updateCachedBlogActivity(blog_id, authoritativeActivity);
      } catch (error) {
        setLikedByUser(wasLiked);
        setBlog((currentBlog) => ({
          ...currentBlog,
          activity: {
            ...currentBlog.activity,
            total_likes: Math.max(0, (currentBlog.activity?.total_likes || 0) + (wasLiked ? 1 : -1)),
          },
        }));
        toast.error(error.response?.data?.error || "Could not update your like. Please try again.");
      } finally {
        setLikePending(false);
      }
    } else {
      // not logged in
      toast.error("Please signin to like this blog");
    }
  };

  return (
    <>
      <hr className="border-grey my-2" />

      <div className="flex gap-4 md:gap-6 justify-between">
        <div className="flex gap-2 md:gap-3 items-center">
          <button
            onClick={handleLike}
            disabled={likePending}
            className={
              "w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center " +
              (islikedByUser ? "bg-red/20 text-red" : "bg-grey/80")
            }
          >
            <i
              className={
                "fi text-base md:text-lg " +
                (islikedByUser ? "fi-sr-heart" : "fi-rr-heart")
              }
            ></i>
          </button>
          <p className="text-base md:text-xl text-dark-grey">{total_likes}</p>

          <button
            onClick={() => setCommentsWrapper((preVal) => !preVal)}
            className="w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center bg-grey/80"
          >
            <i className="fi fi-rr-comment-dots text-base md:text-lg"></i>
          </button>
          <p className="text-base md:text-xl text-dark-grey">
            {total_comments}
          </p>
        </div>

        <div className="flex gap-3 md:gap-6 items-center">
          {username == author_username ? (
            <Link
              to={`/editor/${blog_id}`}
              className="underline hover:text-purple text-sm md:text-base"
            >
              Edit
            </Link>
          ) : (
            ""
          )}

          <Link
            to={`https://twitter.com/intent/tweet?text=Read ${title}&url=${location.href}`}
          >
            <i className="fi fi-brands-twitter text-lg md:text-xl hover:text-twitter"></i>
          </Link>
        </div>
      </div>

      <hr className="border-grey my-2" />
    </>
  );
};

export default BlogInteraction;
