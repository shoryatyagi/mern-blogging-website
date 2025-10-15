import { useContext, useRef, useState } from "react";
import AnimationWraper from "../common/page-animation";
import InputBox from "../components/input.component";
import toast, { Toaster } from "react-hot-toast";
import axios from "axios";
import { UserContext } from "../App";

const ChangePassword = () => {
  let ChangePasswordForm = useRef();
  let passwordRegex = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{6,20}$/;
  let {
    userAuth: { access_token },
  } = useContext(UserContext);

  const handleSubmit = (e) => {
    e.preventDefault();
    let form = new FormData(ChangePasswordForm.current);
    let formData = {};
    for (let [key, value] of form.entries()) {
      formData[key] = value;
    }

    let { currentPassword, newPassword } = formData;
    if (!currentPassword.length || !newPassword.length) {
      return toast.error("Please fill all the fields");
    }
    if (
      !passwordRegex.test(currentPassword) ||
      !passwordRegex.test(newPassword)
    ) {
      return toast.error(
        "Password should be 6 to 20 characters long with a numeic, 1 lowercase and 1 uppercase letters"
      );
    }

    e.target.setAttribute("disabled", true);
    let loadingToast = toast.loading("Changing Password...");
    axios
      .post(import.meta.env.VITE_SERVER_DOMAIN + "/change-password", formData, {
        headers: {
          Authorization: `Bearer ${access_token}`,
        },
      })
      .then(() => {
        toast.dismiss(loadingToast);
        e.target.removeAttribute("disabled");
        return toast.success("Password Changed Successfully");
      })
      .catch(({ response }) => {
        toast.dismiss(loadingToast);
        e.target.removeAttribute("disabled");
        return toast.error(response.data.error);
      });
  };
  return (
    <AnimationWraper>
      <Toaster />
      <form ref={ChangePasswordForm}>
        <h1 className="max-md:hidden">Chnage Password</h1>

        <div className="py-10 w-full md:max-w-[400px]">
          <InputBox
            name="currentPassword"
            type="password"
            className="profile-edit-input"
            placeholder={"Current Password"}
            icon="fi-rr-unlock"
          />
          <InputBox
            name="newPassword"
            type="password"
            className="profile-edit-input"
            placeholder={"New Password"}
            icon="fi-rr-unlock"
          />
        </div>

        <button onClick={handleSubmit} className="btn-dark px-10" type="submit">
          Change Password
        </button>
      </form>
    </AnimationWraper>
  );
};
export default ChangePassword;
