import { Link, useNavigate, useParams } from "react-router-dom";
import logo from "../imgs/logo.png";
import defaultBanner from "../imgs/blog banner.png";
import AnimationWraper from "../common/page-animation";
import { uploadImage } from "../common/aws";
import { useContext, useEffect, useState } from "react";
import { Toaster, toast } from "react-hot-toast";
import { EditorContext } from "../pages/editor.pages";
import EditorJS from "@editorjs/editorjs";
import { tools } from "./tools.component";
import axios from "axios";
import { UserContext } from "../App";

const BlogEditor = () => {
  let {
    blog: { title, banner, content, tags, des },
    setBlog,
    setEditorState,
    textEditor,
    setTextEditor,
  } = useContext(EditorContext);
  let {
    userAuth: { access_token },
  } = useContext(UserContext);

  let { blog_id } = useParams();
  let navigate = useNavigate();
  // Use state to store the editor instance

  useEffect(() => {
    if (!textEditor.isReady) {
      const editorInstance = new EditorJS({
        holderId: "textEditor",
        data: Array.isArray(content) ? content[0] : content, // Empty initial content
        tools: tools,
        placeholder: "Let's write an awesome story...",
      });

      setTextEditor(editorInstance);
    }
  }, []);

  const handleBannerUpload = async (e) => {
    console.log(e);
    let img = e.target.files[0];
    if (img) {
      let loadingToast = toast.loading("Uploading...");
      await uploadImage(img)
        .then((url) => {
          if (url) {
            setBlog((prev) => ({ ...prev, banner: url }));
            toast.dismiss(loadingToast);
            toast.success("Uploaded 👍");
          }
        })
        .catch((err) => {
          toast.dismiss(loadingToast);
          toast.error("Failed to upload 😔");
        });
    }
  };

  const handleTitleKeyDown = (e) => {
    if (e.keyCode === 13) {
      e.preventDefault();
    }
  };

  const handleTitleChnage = (e) => {
    let input = e.target;
    input.style.height = "auto";
    input.style.height = input.scrollHeight + "px";

    setBlog((prev) => ({ ...prev, title: input.value }));
  };

  const handlePublishEvent = () => {
    if (!banner.length) {
      toast.error("Please upload a banner image");
      return;
    }
    if (!title.length) {
      toast.error("Write Blog title to publish");
      return;
    }

    if (textEditor && textEditor.isReady) {
      textEditor
        .save()
        .then((data) => {
          if (data.blocks.length) {
            setBlog((prev) => ({ ...prev, content: data }));
            setEditorState("publish");
          } else {
            toast.error("Write something in your block to publish it");
          }
        })
        .catch((err) => {
          console.log(err);
        });
    } else {
      toast.error("Editor is not ready yet!");
    }
  };
  const handleSaveDraft = async (e) => {
    if (e.target.classList.contains("disable")) {
      return; // Prevent multiple submissions
    }

    // Validation checks
    if (!title.length) {
      return toast.error("Write blog title before saving it as a draft");
    }

    const loadingToast = toast.loading("Saving Draft...");
    e.target.classList.add("disable"); // Disable button to prevent multiple clicks
    if (textEditor.isReady) {
      textEditor
        .save()
        .then(async (content) => {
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
            toast.success("Blog Saved as Draft 👍");

            setTimeout(() => {
              navigate("/"); // Redirect to home page
            }, 500);
          } catch (error) {
            e.target.classList.remove("disable");
            toast.dismiss(loadingToast);

            // Check for error response
            if (
              error.response &&
              error.response.data &&
              error.response.data.error
            ) {
              return toast.error(`${error.response.data.error} 👎`);
            }

            // General error handling
            console.error(error);
            return toast.error("An unexpected error occurred 👎");
          }
        })
        .catch((error) => {
          e.target.classList.remove("disable");
          toast.dismiss(loadingToast);
          console.error(error);
          toast.error("An unexpected error occurred 👎");
        });
    }
  };

  let blogObj = {
    title,
    banner,
    des,
    content,
    tags,
    draft: true,
  };
  console.log(blogObj);

  return (
    <>
      <nav className="navbar">
        <Link to="/" className="flex-none w-10">
          <img src={logo} alt="Logo" />
        </Link>
        <p className="max-md:hidden text-black line-clamp-1 w-full">
          {title.length ? title : "New Blog"}
        </p>

        <div className="flex gap-4 ml-auto">
          <button className="btn-dark py-2 " onClick={handlePublishEvent}>
            Publish
          </button>
          <button className="btn-light py-2 " onClick={handleSaveDraft}>
            Save Draft
          </button>
        </div>
      </nav>

      <Toaster />
      <AnimationWraper>
        <section>
          <div className="mx-auto max-w-[900px] w-full">
            <div className="relative aspect-video bg-white border-4 border-grey hover:opacity-80">
              <label htmlFor="uploadBanner">
                <img
                  src={banner ? banner : defaultBanner}
                  alt="Banner"
                  className="z-20"
                />
                <input
                  id="uploadBanner"
                  type="file"
                  accept=".png ,.jpg,.jpeg"
                  hidden
                  onChange={handleBannerUpload}
                />
              </label>
            </div>

            <textarea
              defaultValue={title}
              placeholder="Blog Title"
              className="text-4xl font-medium w-full h- outline-none resize-none mt-10 leading-tight placeholder:opacity-30"
              onKeyDown={handleTitleKeyDown}
              onChange={handleTitleChnage}
            ></textarea>
            <hr className="w-full opacity-10 my-2" />

            <div id="textEditor" className="font-gelasio"></div>
          </div>
        </section>
      </AnimationWraper>
    </>
  );
};

export default BlogEditor;
