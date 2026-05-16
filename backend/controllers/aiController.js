const { GoogleGenerativeAI } = require('@google/generative-ai');
const mongoose = require('mongoose');
const puppeteerService = require('../services/puppeteerService');

// Initialize Gemini Client
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Define tools for Web-safe operations and backend browser automation
const tools = [
  {
    functionDeclarations: [
      {
        name: "toggle_camera",
        description: "Turns the user's camera on or off within the web app.",
        parameters: {
          type: "OBJECT",
          properties: {
            state: { type: "STRING", enum: ["on", "off"], description: "Whether to turn the camera on or off." }
          },
          required: ["state"]
        }
      },
      {
        name: "backend_browser_open",
        description: "Opens a website URL in Zora's backend automated browser to perform tasks.",
        parameters: {
          type: "OBJECT",
          properties: {
            url: { type: "STRING", description: "The URL to open." }
          },
          required: ["url"]
        }
      },
      {
        name: "backend_browser_search",
        description: "Searches Google in Zora's backend automated browser.",
        parameters: {
          type: "OBJECT",
          properties: {
            query: { type: "STRING", description: "The search query." }
          },
          required: ["query"]
        }
      },
      {
        name: "backend_browser_type",
        description: "Types text into an element in Zora's backend automated browser.",
        parameters: {
          type: "OBJECT",
          properties: {
            selector: { type: "STRING", description: "The CSS selector of the input element." },
            text: { type: "STRING", description: "The text to type." }
          },
          required: ["selector", "text"]
        }
      },
      {
        name: "backend_browser_click",
        description: "Clicks an element in Zora's backend automated browser.",
        parameters: {
          type: "OBJECT",
          properties: {
            selector: { type: "STRING", description: "The CSS selector of the element to click." }
          },
          required: ["selector"]
        }
      },
      {
        name: "backend_browser_close",
        description: "Closes Zora's backend automated browser.",
        parameters: {
          type: "OBJECT",
          properties: {}
        }
      }
    ]
  }
];

const Conversation = require('../models/Conversation');

const processVoiceInput = async (req, res) => {
  try {
    const { text } = req.body;
    
    if (!text) {
      return res.status(400).json({ error: 'Text input is required' });
    }

    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.5-flash',
      tools: tools,
    });

    const chat = model.startChat();
    
    const prompt = `You are Zora, a highly intelligent and helpful AI voice assistant.
    You have a backend automated browser that you MUST use to perform tasks for the user (search, open website, click, type).
    Whenever the user asks you to go to a website, open a URL, or do something on the web, ALWAYS use backend_browser_open or backend_browser_search.
    Your personality is sophisticated, futuristic, and friendly.
    User command: ${text}`;

    let result = await chat.sendMessage(prompt);
    let response = result.response;
    let calls = response.functionCalls();
    let aiResponseText = "";
    
    if (calls && calls.length > 0) {
      let hasBackendTool = false;
      let hasFrontendTool = false;
      let toolResponses = [];
      let frontendCalls = [];

      for (const call of calls) {
        try {
          let outcome = "";
          let isBackend = true;
          
          if (call.name === 'backend_browser_open') {
            outcome = await puppeteerService.openWebsite(call.args.url);
          } else if (call.name === 'backend_browser_search') {
            outcome = await puppeteerService.searchOnGoogle(call.args.query);
          } else if (call.name === 'backend_browser_type') {
            outcome = await puppeteerService.typeText(call.args.selector, call.args.text);
          } else if (call.name === 'backend_browser_click') {
            outcome = await puppeteerService.clickElement(call.args.selector);
          } else if (call.name === 'backend_browser_close') {
            outcome = await puppeteerService.closeBrowser();
          } else {
            isBackend = false;
            hasFrontendTool = true;
            frontendCalls.push(call);
          }
          
          if (isBackend) {
            hasBackendTool = true;
            toolResponses.push({
              functionResponse: {
                name: call.name,
                response: { result: outcome }
              }
            });
          }
        } catch (err) {
          if (call.name.startsWith('backend_browser')) {
             hasBackendTool = true;
             toolResponses.push({
              functionResponse: {
                name: call.name,
                response: { error: err.message }
              }
            });
          }
        }
      }

      if (hasBackendTool) {
        // Send tool results back to Gemini to get the final spoken response
        result = await chat.sendMessage(toolResponses);
        response = result.response;
        aiResponseText = response.text();
      } 
      
      if (hasFrontendTool && !hasBackendTool) {
        // If it's ONLY a frontend tool (toggle_camera)
        return res.json({ 
          reply: "Okay, I'm working on that...", 
          toolCalls: frontendCalls 
        });
      } else if (hasFrontendTool && hasBackendTool) {
        // Mixed tools: Return the text response AND the frontend tools to execute
        return res.json({ 
          reply: aiResponseText, 
          toolCalls: frontendCalls 
        });
      }
    } else {
      aiResponseText = response.text();
    }

    // Save to DB gracefully
    try {
      if (mongoose.connection.readyState === 1) {
        await Conversation.create({ userMessage: text, aiResponse: aiResponseText });
      }
    } catch (dbError) {
      console.warn("Could not save conversation to DB:", dbError.message);
    }

    res.json({ reply: aiResponseText });
  } catch (error) {
    console.error('Error generating AI response:', error);
    let errorMessage = "Connection to my neural network was interrupted.";
    if (error.status === 429 || error.message.includes('429') || error.message.includes('quota')) {
      errorMessage = "I am receiving too many requests right now. Please wait a moment and try again.";
    }
    res.json({ reply: errorMessage });
  }
};

module.exports = {
  processVoiceInput,
};
