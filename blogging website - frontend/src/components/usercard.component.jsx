import { Link } from "react-router-dom";

const UserCard = ({ user }) => {
  let {
    personal_info: { fullname, username, profile_img },
  } = user;

  return (
    <Link
      to={`/user/${username}`}
      className="flex gap-3 md:gap-5 items-center mb-4 md:mb-5"
    >
      <img
        src={profile_img}
        className="w-12 h-12 md:w-14 md:h-14 rounded-full"
      />

      <div>
        <h1 className="font-medium text-base md:text-xl line-clamp-2 capitalize">
          {fullname}
        </h1>
        <p className="text-dark-grey text-sm md:text-base">@{username}</p>
      </div>
    </Link>
  );
};

export default UserCard;
