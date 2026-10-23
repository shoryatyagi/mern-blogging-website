import { Link, Outlet, useNavigate } from "react-router-dom";
import darkLogo from "../imgs/logo-dark.png";
import lightLogo from "../imgs/logo-light.png";
import { useContext, useEffect, useRef, useState } from "react";
import { ThemeContext, UserContext } from "../App";
import UserNavigationPanel from "./user-navigation.component";
import axios from "axios";
import { storeInSession } from "../common/session";

const Navbar = () => {
  const [searchBoxVisibility, setSearchBoxVisibility] = useState(false);
  const [userNavPanel, setUserNavPanel] = useState(false);

  const userNavRef = useRef(null);

  let { theme, setTheme } = useContext(ThemeContext);

  let navigate = useNavigate();

  //new solution
  // const { userAuth } = useContext(UserContext);
  // const access_token = userAuth?.access_token;
  // const profile_img = userAuth?.profile_img;

  const {
    userAuth: { access_token, profile_img, new_notification_available },
    setUserAuth,
  } = useContext(UserContext);

  useEffect(() => {
    if (!access_token) return;

    let isActive = true;
    const checkForNotifications = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const { data } = await axios.get(
          import.meta.env.VITE_SERVER_DOMAIN + "/new-notification",
          { headers: { Authorization: `Bearer ${access_token}` } },
        );
        if (!isActive) return;
        setUserAuth((current) => {
          if (current.new_notification_available === data.new_notification_available) return current;
          const updated = { ...current, ...data };
          storeInSession("user", JSON.stringify(updated));
          return updated;
        });
      } catch (err) {
        console.log(err);
      }
    };

    checkForNotifications();
    const intervalId = window.setInterval(checkForNotifications, 15000);
    document.addEventListener("visibilitychange", checkForNotifications);
    return () => {
      isActive = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", checkForNotifications);
    };
  }, [access_token, setUserAuth]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userNavRef.current && !userNavRef.current.contains(event.target)) {
        setUserNavPanel(false);
      }
    };

    if (userNavPanel) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [userNavPanel]);

  const handleUserNavPanel = () => {
    setUserNavPanel((currentVal) => !currentVal);
  };

  const handleSearch = (e) => {
    let query = e.target.value;

    if (e.keyCode == 13 && query.length) {
      navigate(`/search/${query}`);
    }
  };

  const handleBlur = () => {
    setTimeout(() => {
      setUserNavPanel(false);
    }, 200);
  };

  const changeTheme = () => {
    let newTheme = theme == "light" ? "dark" : "light";

    // Add class to prevent transitions during theme change
    document.body.classList.add("theme-transitioning");

    // Use requestAnimationFrame to ensure class is applied before theme changes
    requestAnimationFrame(() => {
      setTheme(newTheme);
      document.body.setAttribute("data-theme", newTheme);
      storeInSession("theme", newTheme);

      // Remove the class after a brief delay to allow paint
      requestAnimationFrame(() => {
        setTimeout(() => {
          document.body.classList.remove("theme-transitioning");
        }, 50);
      });
    });
  };

  return (
    <>
      <nav className="navbar z-50">
        <Link to="/" className="flex-none h-6 md:h-8">
          <img
            src={theme == "light" ? darkLogo : lightLogo}
            className="w-full mt-1"
          />
        </Link>

        <div
          className={
            "absolute bg-white w-full left-0 top-full mt-0.5 border-b border-grey py-4 px-[5vw] md:border-0 md:block md:relative md:inset-0 md:p-0 md:w-auto md:show " +
            (searchBoxVisibility ? "show" : "hide")
          }
        >
          <input
            type="text"
            placeholder="Search"
            className="w-full md:w-auto bg-grey p-3 md:p-4 pl-6 pr-[12%] md:pr-6 rounded-full placeholder:text-dark-grey md:pl-12 text-sm md:text-base"
            onKeyDown={handleSearch}
          />

          <i className="fi fi-rr-search absolute right-[10%] md:pointer-events-none md:left-5 top-1/2 -translate-y-1/2 text-lg md:text-xl text-dark-grey"></i>
        </div>

        <div className="flex items-center gap-2 md:gap-3 lg:gap-6 ml-auto">
          <button
            className="md:hidden bg-grey w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center"
            onClick={() => setSearchBoxVisibility((currentVal) => !currentVal)}
          >
            <i className="fi fi-rr-search text-lg md:text-xl"></i>
          </button>

          <Link
            to="/editor"
            className="hidden md:flex gap-2 link text-sm lg:text-base"
          >
            <i className="fi fi-rr-file-edit"></i>
            <p>Write</p>
          </Link>

          <button
            className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-grey relative hover:bg-black/10"
            onClick={changeTheme}
          >
            <i
              className={
                "fi fi-rr-" +
                (theme == "light" ? "moon-stars" : "sun") +
                " text-xl md:text-2xl block mt-1"
              }
            ></i>
          </button>

          {access_token ? (
            <>
              <Link to="/dashboard/notifications">
                <button className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-grey relative hover:bg-black/10">
                  <i className="fi fi-rr-bell text-xl md:text-2xl block mt-2"></i>
                  {new_notification_available ? (
                    <span className="bg-red w-2.5 h-2.5 md:w-3 md:h-3 rounded-full absolute z-10 top-2 right-2"></span>
                  ) : (
                    ""
                  )}
                </button>
              </Link>

              <div className="relative" ref={userNavRef}>
                <button
                  className="w-10 h-10 md:w-12 md:h-12 mt-1"
                  onClick={handleUserNavPanel}
                >
                  <img
                    src={profile_img}
                    className="w-full h-full object-cover rounded-full"
                  />
                </button>

                {userNavPanel ? (
                  <UserNavigationPanel setUserNavPanel={setUserNavPanel} />
                ) : (
                  ""
                )}
              </div>
            </>
          ) : (
            <>
              <Link className="btn-dark py-2 text-sm md:text-base" to="/signin">
                Sign In
              </Link>
              <Link
                className="btn-light py-2 hidden md:block text-sm md:text-base"
                to="/signup"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>
      </nav>

      <Outlet />
    </>
  );
};

export default Navbar;
