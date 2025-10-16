# AI Writer Feature Setup Guide

## ✨ Overview

The AI Writer feature allows users to generate blog content using Google's Gemini 1.5 Flash AI directly from the blog editor.

## 🔑 Getting Your Free Gemini API Key

### Step 1: Visit Google AI Studio

Go to: https://makersuite.google.com/app/apikey

### Step 2: Sign In

- Sign in with your Google account
- Accept the terms of service if prompted

### Step 3: Create API Key

1. Click on "Create API Key" or "Get API Key"
2. Select "Create API key in new project" (or choose an existing project)
3. Copy the generated API key

### Step 4: Add to Your .env File

1. Open `server/.env`
2. Replace `YOUR_GEMINI_API_KEY_HERE` with your actual API key:
   ```
   GEMINI_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
   ```

### Step 5: Restart Your Server

```bash
cd server
npm start
```

## 🎨 How to Use the AI Writer

### 1. Open the Blog Editor

- Navigate to `/editor` or click "Write" in the navbar
- You'll see a new "AI Writer" button with a magic wand icon ✨

### 2. Click the AI Writer Button

- A modal will appear asking for your prompt

### 3. Enter Your Prompt

Examples of good prompts:

- "Write an introduction about React hooks and their benefits"
- "Explain the importance of meditation for mental health in 3 paragraphs"
- "Create a guide on how to start a blog in 2025"
- "Write about the top 5 programming languages to learn"

### 4. Generate Content

- Click "Generate with AI"
- Wait a few seconds for the AI to write
- The generated content will be automatically added to your blog editor

### 5. Edit & Customize

- Review the AI-generated content
- Edit, rearrange, or add your personal touch
- Continue writing or generate more content as needed

## 📝 Features

### ✅ Smart Content Parsing

The AI Writer automatically converts the generated content into proper EditorJS blocks:

- **Headings** (# or ## in AI response)
- **Paragraphs** (regular text)
- **Lists** (bullet points starting with - or \*)

### ✅ Context Aware

- AI generates content based on your specific prompt
- Maintains a professional blogging tone
- Formats content for readability

### ✅ Seamless Integration

- Content is added directly to the editor
- No copy-pasting required
- Works with all other EditorJS tools

## 🎯 Tips for Best Results

1. **Be Specific**: Instead of "write about dogs", try "write 3 paragraphs about the benefits of adopting rescue dogs"

2. **Specify Length**: Mention how much content you want (e.g., "3 paragraphs", "500 words")

3. **Define Style**: You can request specific tones (e.g., "write in a casual, friendly tone" or "write professionally")

4. **Use for Different Sections**:
   - Generate introductions
   - Create section content
   - Write conclusions
   - Get ideas for bullet points

## 🔒 Privacy & Security

- Your prompts and generated content are processed through Google's Gemini API
- Content is not stored by the AI service
- Your API key should never be committed to version control
- The API key is only used server-side for security

## 🆓 Free Tier Limits

Google Gemini API Free Tier includes:

- **60 requests per minute**
- **1,500 requests per day**
- More than enough for personal blogging!

If you need more, you can upgrade to a paid plan on Google Cloud.

## 🐛 Troubleshooting

### "AI service not configured" error

- Make sure you added `GEMINI_API_KEY` to `server/.env`
- Restart your server after adding the key

### "Failed to generate content" error

- Check your internet connection
- Verify your API key is correct
- Make sure you haven't exceeded the free tier limits

### Content not appearing in editor

- Make sure your prompt is clear and specific
- Try refreshing the page and trying again
- Check browser console for errors

## 🚀 Future Enhancements (Ideas)

- [ ] AI content rewriting/improvement
- [ ] AI-powered title suggestions
- [ ] AI meta description generator
- [ ] Multiple AI model support (OpenAI, Claude, etc.)
- [ ] Content tone adjustment
- [ ] SEO optimization suggestions

## 📚 Alternative AI APIs

If you prefer different AI services, you can modify `server/server.js`:

### OpenAI (ChatGPT)

- Get API key from: https://platform.openai.com/api-keys
- Paid service, but high quality

### Anthropic Claude

- Get API key from: https://console.anthropic.com/
- Great for long-form content

### Cohere

- Get API key from: https://dashboard.cohere.ai/
- Free tier available

---

**Happy AI-assisted writing! 🚀✨**
