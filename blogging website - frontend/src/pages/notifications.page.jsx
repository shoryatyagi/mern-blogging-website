import axios from "axios";
import { useContext, useEffect, useState } from "react";
import { UserContext } from "../App";
import { filterPaginationData } from "../common/filter-pagination-data";
import Loader from "../components/loader.component";
import AnimationWrapper from "../common/page-animation";
import NoDataMessage from "../components/nodata.component";
import NotificationCard from "../components/notification-card.component";
import LoadMoreDataBtn from "../components/load-more.component";

const Notifications = () => {
  let {
    userAuth,
    userAuth: { access_token, new_notification_available },
    setUserAuth,
  } = useContext(UserContext);

  const [filter, setFilter] = useState("all");
  const [notifications, setNotifications] = useState(null);

  let filters = ["all", "like", "comment", "reply"];

  const fetchNotifications = ({ page, deletedDocCount = 0 }) => {
    axios
      .post(
        import.meta.env.VITE_SERVER_DOMAIN + "/notifications",
        { page, filter, deletedDocCount },
        {
          headers: {
            Authorization: `Bearer ${access_token}`,
          },
        }
      )
      .then(async ({ data: { notifications: data } }) => {
        if (new_notification_available) {
          setUserAuth({ ...userAuth, new_notification_available: false });
        }

        let formatedData = await filterPaginationData({
          state: notifications,
          data,
          page,
          countRoute: "/all-notifications-count",
          data_to_send: { filter },
          user: access_token,
        });

        setNotifications(formatedData);
      })
      .catch((err) => {
        console.log(err);
      });
  };

  useEffect(() => {
    if (access_token) {
      fetchNotifications({ page: 1 });
    }
  }, [access_token, filter]);

  useEffect(() => {
    if (!access_token || notifications == null) return;

    const refreshLatestNotifications = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const { data: { notifications: latest } } = await axios.post(
          import.meta.env.VITE_SERVER_DOMAIN + "/notifications",
          { page: 1, filter },
          { headers: { Authorization: `Bearer ${access_token}` } },
        );
        const refreshed = await filterPaginationData({
          state: null,
          data: latest,
          page: 1,
          countRoute: "/all-notifications-count",
          data_to_send: { filter },
          user: access_token,
          create_new_arr: true,
        });
        setNotifications(refreshed);
      } catch (err) {
        console.log(err);
      }
    };

    const intervalId = window.setInterval(refreshLatestNotifications, 15000);
    document.addEventListener("visibilitychange", refreshLatestNotifications);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", refreshLatestNotifications);
    };
  }, [access_token, filter, notifications !== null]);

  const handleFilter = (e) => {
    let btn = e.target;

    setFilter(btn.innerHTML);

    setNotifications(null);
  };

  return (
    <div className="px-4 md:px-0">
      <h1 className="max-md:hidden text-2xl md:text-3xl">
        Recent Notifications
      </h1>

      <div className="my-6 md:my-8 flex gap-3 md:gap-6 flex-wrap">
        {filters.map((filterName, i) => {
          return (
            <button
              key={i}
              className={
                "py-2 px-4 md:px-6 text-sm md:text-base " +
                (filter == filterName ? "btn-dark" : "btn-light")
              }
              onClick={handleFilter}
            >
              {filterName}
            </button>
          );
        })}
      </div>

      {notifications == null ? (
        <Loader />
      ) : (
        <>
          {notifications.results.length ? (
            notifications.results.map((notification, i) => {
              return (
                <AnimationWrapper key={i} transition={{ delay: i * 0.08 }}>
                  <NotificationCard
                    data={notification}
                    index={i}
                    notificationState={{ notifications, setNotifications }}
                  />
                </AnimationWrapper>
              );
            })
          ) : (
            <NoDataMessage message="Nothing available" />
          )}

          <LoadMoreDataBtn
            state={notifications}
            fetchDataFun={fetchNotifications}
            additionalParam={{ deletedDocCount: notifications.deletedDocCount }}
          />
        </>
      )}
    </div>
  );
};

export default Notifications;
