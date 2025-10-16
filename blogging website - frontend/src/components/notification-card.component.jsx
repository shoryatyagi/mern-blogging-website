import { Link } from "react-router-dom";
import { getDay } from "../common/date";
import { useContext, useState } from "react";
import NotificationCommentField from "./notification-comment-field.component";
import { UserContext } from "../App";
import axios from "axios";

const NotificationCard = ({ data, index, notificationState }) => {
  let [isReplying, setReplying] = useState(false);

  let {
    seen,
    type,
    reply,
    createdAt,
    comment,
    replied_on_comment,
    user,
    user: {
      personal_info: { fullname, username, profile_img },
    },
    blog: { _id, blog_id, title },
    _id: notification_id,
  } = data;

  let {
    userAuth: {
      username: author_username,
      profile_img: author_profile_img,
      access_token,
    },
  } = useContext(UserContext);

  let {
    notifications,
    notifications: { results, totalDocs },
    setNotifications,
  } = notificationState;

  const handleReplyClick = () => {
    setReplying((preVal) => !preVal);
  };

  const handleDelete = (comment_id, type, target) => {
    target.setAttribute("disabled", true);

    axios
      .post(
        import.meta.env.VITE_SERVER_DOMAIN + "/delete-comment",
        { _id: comment_id },
        {
          headers: {
            Authorization: `Bearer ${access_token}`,
          },
        }
      )
      .then(() => {
        if (type == "comment") {
          results.splice(index, 1);
        } else {
          delete results[index].reply;
        }

        target.removeAttribute("disabled");
        setNotifications({
          ...notifications,
          results,
          totalDocs: totalDocs - 1,
          deleteDocCount: notifications.deleteDocCount + 1,
        });
      })
      .catch((err) => {
        console.log(err);
      });
  };

  return (
    <div
      className={
        "p-4 md:p-6 border-b border-grey border-l-black " +
        (!seen ? "border-l-2" : "")
      }
    >
      <div className="flex gap-3 md:gap-5 mb-3">
        <img
          src={profile_img}
          className="w-10 h-10 md:w-14 md:h-14 flex-none rounded-full"
        />
        <div className="w-full">
          <h1 className="font-medium text-base md:text-xl text-dark-grey">
            <span className="lg:inline-block hidden capitalize">
              {fullname}
            </span>
            <Link
              to={`/user/${username}`}
              className="mx-1 text-black underline text-sm md:text-base"
            >
              @{username}
            </Link>
            <span className="font-normal text-sm md:text-base">
              {type == "like"
                ? "Liked your blog"
                : type == "comment"
                ? "Commented on"
                : "Replied on"}
            </span>
          </h1>

          {type == "reply" ? (
            <div className="p-3 md:p-4 mt-3 md:mt-4 rounded-md bg-grey">
              <p className="text-sm md:text-base">
                {replied_on_comment.comment}
              </p>
            </div>
          ) : (
            <Link
              to={`/blog/${blog_id}`}
              className="font-medium text-dark-grey hover:underline line-clamp-1 text-sm md:text-base"
            >{`"${title}"`}</Link>
          )}
        </div>
      </div>

      {type != "like" ? (
        <p className="ml-10 md:ml-14 pl-3 md:pl-5 font-gelasio text-base md:text-xl my-4 md:my-5">
          {comment.comment}
        </p>
      ) : (
        ""
      )}

      <div className="ml-10 md:ml-14 pl-3 md:pl-5 mt-3 text-dark-grey flex gap-4 md:gap-8 flex-wrap text-sm md:text-base">
        <p>{getDay(createdAt)}</p>
        {type != "like" ? (
          <>
            {!reply ? (
              <button
                className="underline hover:text-black"
                onClick={handleReplyClick}
              >
                Reply
              </button>
            ) : (
              ""
            )}
            <button
              className="underline hover:text-black"
              onClick={(e) => handleDelete(comment._id, "comment", e.target)}
            >
              Delete
            </button>
          </>
        ) : (
          ""
        )}
      </div>

      {isReplying ? (
        <div className="mt-6 md:mt-8">
          <NotificationCommentField
            _id={_id}
            blog_author={user}
            index={index}
            replyingTo={comment._id}
            setReplying={setReplying}
            notification_id={notification_id}
            notificationData={notificationState}
          />
        </div>
      ) : (
        ""
      )}

      {reply ? (
        <div className="ml-12 md:ml-20 p-4 md:p-5 bg-grey mt-4 md:mt-5 rounded-md">
          <div className="flex gap-2 md:gap-3 mb-3">
            <img
              src={author_profile_img}
              className="w-6 h-6 md:w-8 md:h-8 rounded-full"
            />

            <div>
              <h1 className="font-medium text-base md:text-xl text-dark-grey">
                <Link
                  to={`/user/${author_username}`}
                  className="mx-1 text-black underline text-sm md:text-base"
                >
                  @{author_username}
                </Link>

                <span className="font-normal text-sm md:text-base">
                  replied to
                </span>

                <Link
                  to={`/user/${username}`}
                  className="mx-1 text-black underline text-sm md:text-base"
                >
                  @{username}
                </Link>
              </h1>
            </div>
          </div>

          <p className="ml-8 md:ml-14 font-gelasio text-base md:text-xl my-2">
            {reply.comment}
          </p>

          <button
            className="underline hover:text-black ml-8 md:ml-14 mt-2 text-sm md:text-base"
            onClick={(e) => handleDelete(reply._id, "reply", e.target)}
          >
            Delete
          </button>
        </div>
      ) : (
        ""
      )}
    </div>
  );
};

export default NotificationCard;
