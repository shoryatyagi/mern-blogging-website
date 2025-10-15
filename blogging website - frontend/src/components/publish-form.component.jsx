import { Toaster, toast } from "react-hot-toast";
import AnimationWraper from "../common/page-animation";
import { useContext, useState } from "react";
import { EditorContext } from "../pages/editor.pages";
import Tag from "./tags.component";
import axios from "axios";
import { UserContext } from "../App";
import { useNavigate, useParams } from "react-router-dom";

const PublishForm = () => {
  let characterLimit = 200;
  let tagLimit = 10;
  let { blog_id } = useParams();
  let {
    blog: { banner, title, tags, des, content },
    setBlog,
    setEditorState,
  } = useContext(EditorContext);
  let {
    userAuth: { access_token },
  } = useContext(UserContext);
  let navigate = useNavigate();
  const handleCloseEvent = () => {
    setEditorState("editor");
  };
  const handleBlogTitleChange = (e) => {
    let input = e.target;
    setBlog((prev) => ({ ...prev, title: input.value }));
  };
  const handleBlogDesChange = (e) => {
    let input = e.target;
    setBlog((prev) => ({ ...prev, des: input.value }));
  };
  const handleTitleKeyDown = (e) => {
    if (e.keyCode === 13) {
      e.preventDefault();
    }
  };
  const handleKeyDown = (e) => {
    if (e.keyCode === 13 || e.keyCode === 188) {
      e.preventDefault();
      let tag = e.target.value.trim(); // Trim unnecessary spaces

      if (tag.length === 0) {
        return; // Don't process empty tags
      }

      if (tags.length >= tagLimit) {
        toast.error(`You can add max ${tagLimit} tags`);
        return;
      }

      if (!tags.includes(tag)) {
        setBlog((prev) => ({ ...prev, tags: [...tags, tag] }));
      } else {
        toast.error("This tag is already added");
      }

      e.target.value = ""; // Reset input field only after successful addition
    }
  };
  const publishBlog = async (e) => {
    if (e.target.classList.contains("disable")) {
      return; // Prevent multiple submissions
    }

    // Validation checks
    if (!title.length) {
      return toast.error("Write Blog title before publishing");
    }
    if (!des.length || des.length > 200) {
      return toast.error(
        `Write a short description of less than ${characterLimit} characters before publishing`
      );
    }
    if (!tags.length) {
      return toast.error("Enter at least one tag to help us rank your blog");
    }

    const loadingToast = toast.loading("Publishing...");
    e.target.classList.add("disable"); // Disable button to prevent multiple clicks

    const blogObj = {
      title,
      banner,
      des,
      content,
      tags,
      draft: false,
    };
    console.log(blogObj);
    try {
      await axios.post(
        `${import.meta.env.VITE_SERVER_DOMAIN}/create-blog`,
        { ...blogObj, id: blog_id },
        {
          headers: {
            Authorization: `Bearer ${access_token}`,
          },
        }
      );

      // On success
      e.target.classList.remove("disable");
      toast.dismiss(loadingToast);
      toast.success("Blog Published 👍");

      setTimeout(() => {
        navigate("/"); // Redirect to home page
      }, 500);
    } catch (error) {
      e.target.classList.remove("disable");
      toast.dismiss(loadingToast);

      // Check for error response
      if (error.response && error.response.data && error.response.data.error) {
        return toast.error(`${error.response.data.error} 👎`);
      }

      // General error handling
      console.error(error);
      return toast.error("An unexpected error occurred 👎");
    }
  };

  return (
    <AnimationWraper>
      <section className="w-screen min-h-screen grid items-center lg:grid-cols-2 py-16 lg:gap-4">
        <Toaster />

        <button
          className="w-12 h-12 absolute right-[5vw] z-10 top-[5%] lg:top-[6%]"
          onClick={handleCloseEvent}
        >
          <i className="fi fi-br-cross"></i>
        </button>

        <div className="max-w-[550px] center mt-10 md:mt-0 ">
          <p className="text-dark-grey mb-1">Preview</p>

          <div className="w-full aspect-video rounded-lg overflow-hidden bg-grey mt-4">
            <img src={banner} />
          </div>

          <h1 className="text-4xl font-medium mt-2 leading-tight line-clamp-1">
            {title}
          </h1>
          <p className="font-gelasio line-clamp-2 text-xl leading-7 mt-4">
            {des}
          </p>
        </div>

        <div className="border-grey lg:border-1 lg:pl-8 ">
          <p className="text-dark-grey mb-2 mt-9">Blog Title</p>
          <input
            type="text"
            placeholder="Blog Title"
            className="input-box pl-4 "
            defaultValue={title}
            onChange={handleBlogTitleChange}
          />
          <p className="text-dark-grey mb-2 mt-9">
            Short description about your blog
          </p>
          <textarea
            maxLength={characterLimit}
            defaultValue={des}
            className="h-40 resize-none leading-7 input-box pl-4"
            onChange={handleBlogDesChange}
            onKeyDown={handleTitleKeyDown}
          ></textarea>

          <p className="mt-1 text-dark-grey text-sm text-right">
            {characterLimit - des.length} characters left
          </p>
          <p className="text-dark-grey mb-2 mt-9">
            Topics - (Helps is searching and ranking your blog post)
          </p>
          <div className="relative input-box pl-2 py-2 pb-4">
            <input
              type="text"
              placeholder="Topic"
              className="sticky input-box bg-white top-0 left-0 pl-4 mb-3 focus:bg-white"
              onKeyDown={handleKeyDown}
            />
            {tags.map((tag, index) => {
              return <Tag key={index} tagIndex={index} tag={tag} />;
            })}
          </div>
          <p className="mt-2 mb-4 text-dark-grey text-sm text-right">
            {tagLimit - tags.length} Tags Left
          </p>

          <button className="btn-dark px-8" onClick={publishBlog}>
            Publish
          </button>
        </div>
      </section>
    </AnimationWraper>
  );
};

export default PublishForm;
