import { useContext, useState } from "react";
import { getDay } from "../common/date";
import { UserContext } from "../App";
import toast from "react-hot-toast";
import CommentField from "./comment-field.component";
import { BlogContext } from "../pages/blog.page";
import axios from "axios";

const CommentCard = ({ index, leftVal, commentData }) => {
  let {
    commented_by: {
      personal_info: { profile_img, fullname, username: commented_by_username },
    },
    commentedAt,
    comment,
    _id,
    children,
  } = commentData;

  let {
    blog,
    blog: {
      comments,
      activity,
      activity: { total_parent_comments },
      comments: { results: commentsArr },
      author: {
        personal_info: { username: blog_author },
      },
    },
    setBlog,
    setTotalParentCommentsLoaded,
  } = useContext(BlogContext);

  let {
    userAuth: { access_token, username },
  } = useContext(UserContext);

  const [isReplying, setReplying] = useState(false);

  const getParentIndex = () => {
    let startingPoint = index - 1;

    try {
      while (
        commentsArr[startingPoint].childrenLevel >= commentData.childrenLevel
      ) {
        startingPoint--;
      }
    } catch {
      startingPoint = undefined;
    }
    return startingPoint;
  };

  const removeCommentsCards = (startingPoint, isDelete = false, latestActivity = null) => {
    const { activityUpdatedAt, ...activityCounts } = latestActivity || {};
    if (commentsArr[startingPoint]) {
      while (
        commentsArr[startingPoint].childrenLevel > commentData.childrenLevel
      ) {
        commentsArr.splice(startingPoint, 1);

        if (!commentsArr[startingPoint]) {
          break;
        }
      }
    }

    if (isDelete) {
      let parentIndex = getParentIndex();

      if (parentIndex != undefined) {
        commentsArr[parentIndex].children = commentsArr[
          parentIndex
        ].children.filter((child) => child != _id);

        if (!commentsArr[parentIndex].children.length) {
          commentsArr[parentIndex].isReplyLoaded = false;
        }
      }
      commentsArr.splice(index, 1);
    }

    if (commentData.childrenLevel == 0 && isDelete) {
      setTotalParentCommentsLoaded((preVal) => preVal - 1);
    }

    setBlog({
      ...blog,
      comments: { results: commentsArr },
      activity: {
        ...activity,
        ...activityCounts,
        total_parent_comments: activityCounts.total_parent_comments ??
          total_parent_comments - (commentData.childrenLevel == 0 && isDelete ? 1 : 0),
        total_comments: activityCounts.total_comments ??
          Math.max(0, (activity.total_comments || 0) - (isDelete ? 1 : 0)),
      },
      activityUpdatedAt: activityUpdatedAt || blog.activityUpdatedAt,
    });
  };

  const loadReplies = ({ skip = 0, currentIndex = index }) => {
    if (commentsArr[currentIndex].children.length) {
      // Don't hide if already loaded, just load more
      if (!commentsArr[currentIndex].isReplyLoaded) {
        axios
          .post(import.meta.env.VITE_SERVER_DOMAIN + "/get-replies", {
            _id: commentsArr[currentIndex]._id,
            skip,
          })
          .then(({ data: { replies } }) => {
            commentsArr[currentIndex].isReplyLoaded = true;

            for (let i = 0; i < replies.length; i++) {
              replies[i].childrenLevel =
                commentsArr[currentIndex].childrenLevel + 1;

              commentsArr.splice(currentIndex + 1 + i + skip, 0, replies[i]);
            }

            setBlog({
              ...blog,
              comments: { ...comments, results: commentsArr },
            });
          })
          .catch((err) => {
            console.log(err);
          });
      }
    }
  };

  const deleteComment = (e) => {
    e.target.setAttribute("disabled", true);

    axios
      .post(
        import.meta.env.VITE_SERVER_DOMAIN + "/delete-comment",
        { _id },
        {
          headers: {
            Authorization: `Bearer ${access_token}`,
          },
        }
      )
      .then(({ data }) => {
        e.target.removeAttribute("disabled");
        removeCommentsCards(index + 1, true, data.activity);
      })
      .catch((err) => {
        console.log(err);
      });
  };

  const hideReplies = () => {
    commentData.isReplyLoaded = false;

    removeCommentsCards(index + 1);
  };

  const handleReplyClick = () => {
    if (!access_token) {
      return toast.error("Sign-in to leave a reply");
    }

    // Auto-load replies when user clicks Reply (YouTube style)
    if (!commentData.isReplyLoaded && children.length > 0) {
      loadReplies({ skip: 0, currentIndex: index });
    }

    setReplying((preVal) => !preVal);
  };

  const LoadMoreRepliesButton = () => {
    let parentIndex = getParentIndex();
    let button = (
      <button
        onClick={() =>
          loadReplies({ skip: index - parentIndex, currentIndex: parentIndex })
        }
        className="text-dark-grey p-2 px-3 hover:bg-grey/30 rounded-md flex items-center gap-2"
      >
        Load More Replies
      </button>
    );

    if (commentsArr[index + 1]) {
      if (
        commentsArr[index + 1].childrenLevel < commentsArr[index].childrenLevel
      ) {
        if (index - parentIndex < commentsArr[parentIndex].children.length) {
          return button;
        }
      }
    } else {
      if (parentIndex) {
        if (index - parentIndex < commentsArr[parentIndex].children.length) {
          return button;
        }
      }
    }
  };

  return (
    <div className="w-full">
      <div className="flex gap-3 md:gap-5 mt-4 md:mt-5">
        {/* Left border for nested replies - YouTube style */}
        {commentData.childrenLevel > 0 ? (
          <div className="w-[2px] bg-grey/50 flex-shrink-0"></div>
        ) : (
          ""
        )}

        <div className="w-full">
          <div className="p-4 md:p-6 rounded-md border border-grey">
            <div className="flex gap-2 md:gap-3 items-center mb-4 md:mb-8">
              <img
                src={profile_img}
                className="w-5 h-5 md:w-6 md:h-6 rounded-full"
              />
              <p className="line-clamp-1 text-xs md:text-sm">
                {fullname} @{commented_by_username}
              </p>
              <p className="min-w-fit text-xs md:text-sm">
                {getDay(commentedAt)}
              </p>
            </div>

            <p className="font-gelasio text-base md:text-xl ml-2 md:ml-3">
              {comment}
            </p>

            <div className="flex gap-3 md:gap-5 items-center mt-4 md:mt-5 flex-wrap">
              {children.length > 0 && !commentData.isReplyLoaded ? (
                <button
                  className="text-dark-grey p-2 px-3 hover:bg-grey/30 rounded-md flex items-center gap-2 text-xs md:text-sm"
                  onClick={loadReplies}
                >
                  <i className="fi fi-rs-comment-dots"></i>View{" "}
                  {children.length}{" "}
                  {children.length === 1 ? "Reply" : "Replies"}
                </button>
              ) : children.length > 0 && commentData.isReplyLoaded ? (
                <button
                  className="text-dark-grey p-2 px-3 hover:bg-grey/30 rounded-md flex items-center gap-2 text-xs md:text-sm"
                  onClick={hideReplies}
                >
                  <i className="fi fi-rs-comment-dots"></i>Hide{" "}
                  {children.length}{" "}
                  {children.length === 1 ? "Reply" : "Replies"}
                </button>
              ) : (
                ""
              )}

              <button
                className="underline text-xs md:text-sm"
                onClick={handleReplyClick}
              >
                Reply
              </button>

              {username == commented_by_username || username == blog_author ? (
                <button
                  className="p-2 px-3 rounded-md border border-grey ml-auto hover:bg-red/30 hover:text-red flex items-center text-xs md:text-sm"
                  onClick={deleteComment}
                >
                  <i className="fi fi-rr-trash pointer-events-none"></i>
                </button>
              ) : (
                ""
              )}
            </div>

            {isReplying ? (
              <div className="mt-6 md:mt-8">
                <CommentField
                  action="reply"
                  index={index}
                  replyingTo={_id}
                  setReplying={setReplying}
                />
              </div>
            ) : (
              ""
            )}
          </div>

          <LoadMoreRepliesButton />
        </div>
      </div>
    </div>
  );
};

export default CommentCard;
