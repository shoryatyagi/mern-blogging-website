import { Link } from "react-router-dom";
import { getDay } from "../common/date";

const BlogPostCard = ({ content, author }) => {
  let {
    publishedAt,
    tags,
    title,
    des,
    banner,
    activity: { total_likes },
    blog_id: id,
  } = content;
  let { fullname, profile_img, username } = author;

  return (
    <Link
      to={`/blog/${id}`}
      className="flex gap-4 md:gap-8 items-center border-b border-grey pb-5 mb-4"
    >
      <div className="w-full">
        <div className="flex gap-2 items-center mb-4 md:mb-7">
          <img src={profile_img} className="w-6 h-6 rounded-full" />
          <p className="line-clamp-1 text-sm md:text-base">
            <span className="capitalize">{fullname}</span> @{username}
          </p>

          <p className="min-w-fit text-sm md:text-base">
            {getDay(publishedAt)}
          </p>
        </div>

        <h1 className="blog-title text-lg md:text-2xl">{title}</h1>

        <p className="my-2 md:my-3 text-base md:text-xl font-gelasio leading-6 md:leading-7 max-sm:hidden md:max-[1100px]:hidden line-clamp-2">
          {des}
        </p>

        <div className="flex gap-3 md:gap-4 mt-4 md:mt-7">
          <span className="btn-light py-1 px-3 md:px-4 text-sm md:text-base">
            {tags[0]}
          </span>
          <span className="ml-2 md:ml-3 flex items-center gap-1 md:gap-2 text-dark-grey text-sm md:text-base">
            <i className="fi fi-rr-heart text-lg md:text-xl"></i>
            {total_likes}
          </span>
        </div>
      </div>

      <div className="h-20 w-20 md:h-28 md:w-28 aspect-square bg-grey flex-shrink-0">
        <img
          src={banner}
          className="w-full h-full aspect-square object-cover"
        />
      </div>
    </Link>
  );
};

export default BlogPostCard;
