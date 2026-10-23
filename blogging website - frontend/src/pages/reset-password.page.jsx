import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "axios";
import AnimationWrapper from "../common/page-animation";
import InputBox from "../components/input.component";
import { Toaster, toast } from "react-hot-toast";

const passwordRegex = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{6,20}$/;

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const formRef = useRef(null);
  const [isComplete, setIsComplete] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const token = searchParams.get("token");

  const handleSubmit = async (event) => {
    event.preventDefault();
    const password = new FormData(formRef.current).get("password")?.toString() || "";
    if (!token) return toast.error("This reset link is missing or invalid. Request a new one.");
    if (!passwordRegex.test(password)) {
      return toast.error("Use 6 to 20 characters with a number, lowercase letter, and uppercase letter");
    }

    setIsSubmitting(true);
    try {
      const { data } = await axios.post(
        `${import.meta.env.VITE_SERVER_DOMAIN}/reset-password`,
        { token, password },
      );
      setIsComplete(true);
      toast.success(data.message);
    } catch (error) {
      toast.error(error.response?.data?.error || "Could not reset your password. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimationWrapper>
      <section className="h-cover flex items-center justify-center px-4">
        <Toaster />
        <form ref={formRef} onSubmit={handleSubmit} className="w-full max-w-[400px]">
          <h1 className="text-3xl md:text-4xl font-gelasio text-center mb-5">Reset your password</h1>
          <p className="text-dark-grey text-center mb-10">
            {isComplete ? "Your password has been updated." : "Choose a new password for your account."}
          </p>
          {!isComplete && (
            <>
              <InputBox name="password" type="password" placeholder="New password" icon="fi-rr-key" />
              <p className="text-dark-grey text-sm mt-1">6–20 characters, including uppercase, lowercase, and a number.</p>
              <button className="btn-dark center mt-8" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Updating..." : "Update password"}
              </button>
            </>
          )}
          <p className="mt-8 text-center text-dark-grey">
            <Link to="/signin" className="underline text-black">Back to sign in</Link>
          </p>
        </form>
      </section>
    </AnimationWrapper>
  );
};

export default ResetPassword;
