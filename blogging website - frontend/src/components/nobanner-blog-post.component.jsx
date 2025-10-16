import { Link } from "react-router-dom";
import { getDay } from "../common/date";

const MinimalBlogPost = ({ blog, index }) => {
  let {
    title,
    blog_id: id,
    author: {
      personal_info: { fullname, username, profile_img },
    },
    publishedAt,
  } = blog;

  return (
    <Link to={`/blog/${id}`} className="flex gap-3 md:gap-5 mb-6 md:mb-8">
      <h1 className="blog-index text-2xl md:text-3xl">
        {index < 10 ? "0" + (index + 1) : index}
      </h1>

      <div>
        <div className="flex gap-2 items-center mb-4 md:mb-7">
          <img
            src={profile_img}
            className="w-5 h-5 md:w-6 md:h-6 rounded-full"
          />
          <p className="line-clamp-1 text-xs md:text-sm">
            <span className="capitalize">{fullname}</span> @{username}
          </p>
          <p className="min-w-fit text-xs md:text-sm">{getDay(publishedAt)}</p>
        </div>

        <h1 className="blog-title text-base md:text-xl">{title}</h1>
      </div>
    </Link>
  );
};

export default MinimalBlogPost;
