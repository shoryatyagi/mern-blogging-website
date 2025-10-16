import { useContext, useState } from "react";
import { EditorContext } from "../pages/editor.pages";
import toast from "react-hot-toast";
import axios from "axios";
import { UserContext } from "../App";

const AIWriter = ({ show, onClose }) => {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const { textEditor } = useContext(EditorContext);
  const {
    userAuth: { access_token },
  } = useContext(UserContext);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      return toast.error("Please enter a prompt for AI to generate content");
    }

    if (!textEditor.isReady) {
      return toast.error("Editor is not ready");
    }

    setLoading(true);
    const loadingToast = toast.loading("AI is writing your content...");

    try {
      const { data } = await axios.post(
        import.meta.env.VITE_SERVER_DOMAIN + "/ai-generate-content",
        { prompt },
        {
          headers: {
            Authorization: `Bearer ${access_token}`,
          },
        }
      );

      toast.dismiss(loadingToast);
      toast.success("Content generated successfully!");

      // Parse the AI response and add blocks to editor
      const blocks = parseAIResponse(data.content);

      // Get current editor data
      const currentData = await textEditor.save();

      // Add new blocks to the editor
      blocks.forEach((block) => {
        textEditor.blocks.insert(block.type, block.data);
      });

      setPrompt("");
      onClose();
    } catch (err) {
      toast.dismiss(loadingToast);
      toast.error(err.response?.data?.error || "Failed to generate content");
    } finally {
      setLoading(false);
    }
  };

  const parseAIResponse = (content) => {
    // Split content into paragraphs and create EditorJS blocks
    const paragraphs = content.split("\n\n").filter((p) => p.trim());
    const blocks = [];

    paragraphs.forEach((paragraph) => {
      const trimmed = paragraph.trim();

      // Check if it's a heading
      if (trimmed.startsWith("#")) {
        const level = trimmed.match(/^#+/)[0].length;
        const text = trimmed.replace(/^#+\s*/, "");
        blocks.push({
          type: "header",
          data: {
            text: text,
            level: Math.min(level, 3), // EditorJS supports levels 1-6, we use 1-3
          },
        });
      }
      // Check if it's a list item
      else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        const items = trimmed
          .split("\n")
          .filter((item) => item.trim())
          .map((item) => item.replace(/^[-*]\s*/, ""));
        blocks.push({
          type: "list",
          data: {
            style: "unordered",
            items: items,
          },
        });
      }
      // Regular paragraph
      else {
        blocks.push({
          type: "paragraph",
          data: {
            text: trimmed,
          },
        });
      }
    });

    return blocks;
  };

  if (!show) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-2xl mx-4 p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">✨ AI Writing Assistant</h2>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full hover:bg-grey flex items-center justify-center"
          >
            <i className="fi fi-br-cross text-xl"></i>
          </button>
        </div>

        <div className="mb-6">
          <label className="block text-dark-grey mb-2">
            What would you like AI to write about?
          </label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="E.g., 'Write an introduction about React hooks' or 'Explain the benefits of meditation'"
            className="input-box resize-none h-32 w-full"
            disabled={loading}
          />
        </div>

        <div className="bg-grey/30 rounded-lg p-4 mb-6">
          <p className="text-sm text-dark-grey">
            <strong>💡 Tips:</strong>
          </p>
          <ul className="text-sm text-dark-grey mt-2 space-y-1 ml-4 list-disc">
            <li>Be specific about the topic and style you want</li>
            <li>Mention the length (e.g., "Write 3 paragraphs about...")</li>
            <li>The AI will add content at the end of your current blog</li>
          </ul>
        </div>

        <div className="flex gap-4 justify-end">
          <button
            onClick={onClose}
            className="btn-light px-8"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            onClick={handleGenerate}
            className="btn-dark px-8 flex items-center gap-2"
            disabled={loading}
          >
            {loading ? (
              <>
                <i className="fi fi-rr-spinner animate-spin"></i>
                Generating...
              </>
            ) : (
              <>
                <i className="fi fi-rr-magic-wand"></i>
                Generate with AI
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AIWriter;
