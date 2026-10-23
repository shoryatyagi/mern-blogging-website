import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import AnimationWrapper from "../common/page-animation";
import InputBox from "../components/input.component";
import { Toaster, toast } from "react-hot-toast";

const ForgotPassword = () => {
  const formRef = useRef(null);
  const [emailSent, setEmailSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const email = new FormData(formRef.current).get("email")?.toString().trim();
    if (!email) return toast.error("Enter your email address");

    setIsSubmitting(true);
    try {
      const { data } = await axios.post(
        `${import.meta.env.VITE_SERVER_DOMAIN}/forgot-password`,
        { email },
      );
      setEmailSent(true);
      toast.success(data.message);
    } catch (error) {
      toast.error(error.response?.data?.error || "Could not send the reset email. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimationWrapper>
      <section className="h-cover flex items-center justify-center px-4">
        <Toaster />
        <form ref={formRef} onSubmit={handleSubmit} className="w-full max-w-[400px]">
          <h1 className="text-3xl md:text-4xl font-gelasio text-center mb-5">Forgot your password?</h1>
          <p className="text-dark-grey text-center mb-10">
            {emailSent
              ? "If an account exists for that email, you’ll receive a reset link shortly."
              : "Enter the email address you used to create your account and we’ll send you a reset link."}
          </p>
          <InputBox name="email" type="email" placeholder="Email" icon="fi-rr-envelope" />
          <button className="btn-dark center mt-8" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Sending..." : "Send reset link"}
          </button>
          <p className="mt-8 text-center text-dark-grey">
            Remembered it? <Link to="/signin" className="underline text-black">Sign in</Link>
          </p>
        </form>
      </section>
    </AnimationWrapper>
  );
};

export default ForgotPassword;
