require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

async function test() {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const tools = [
    {
      functionDeclarations: [
        {
          name: "backend_browser_open",
          description: "Opens a website",
          parameters: {
            type: "OBJECT",
            properties: { url: { type: "STRING" } },
            required: ["url"]
          }
        }
      ]
    }
  ];

  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash', tools });
  const chat = model.startChat();
  
  try {
    let result = await chat.sendMessage("Go to https://google.com");
    let response = result.response;
    let calls = response.functionCalls();
    
    if (calls) {
      console.log("Got calls:", calls);
      let toolResponses = calls.map(c => ({
        functionResponse: {
          name: c.name,
          response: { result: "Success" }
        }
      }));
      
      console.log("Sending tool responses:", toolResponses);
      result = await chat.sendMessage(toolResponses);
      console.log("Final response:", result.response.text());
    } else {
      console.log("No calls, text:", response.text());
    }
  } catch (err) {
    console.error("ERROR:", err);
  }
}

test();
