import 'dotenv/config';
import express from 'express';
import {
  ButtonStyleTypes,
  InteractionResponseFlags,
  InteractionResponseType,
  InteractionType,
  MessageComponentTypes,
  verifyKeyMiddleware,
} from 'discord-interactions';
import { getRandomEmoji, DiscordRequest } from './utils.js';
import { getShuffledOptions, getResult } from './game.js';

//ngrok integration
import ngrok from '@ngrok/ngrok';

async function startTunnel() {
    try {
        const session = await new ngrok.SessionBuilder()
            .authtoken(process.env.NGROK_TOKEN) // Replace with your token
            .connect();

        const tunnel = await session.httpEndpoint()
            .listen();

        console.log(`Ngrok Tunnel Active: ${tunnel.url()}`);
        
        // This routes the public traffic directly to your port 3000
        await tunnel.forward("localhost:3000");

    } catch (err) {
        console.error("Ngrok failed to launch natively:", err);
    }
}

startTunnel();


// Create an express app
const app = express();
// Get port, or default to 3000
const PORT = process.env.PORT || 3000;
// To keep track of our active games
const activeGames = {};


// Helper function to change role color
async function changeRoleColor(guildId, roleId, colorHex, accessToken) {
  // Remove the # if present and convert to decimal
  const color = parseInt(colorHex.replace('#', ''), 16);
  
    if (isNaN(color) || color < 0 || color > 16777215) 
    {
      throw new Error('Invalid color format. Use a valid hex color like ff00aa');
    }

  // Discord API endpoint for modifying a role
  const endpoint = `/guilds/${guildId}/roles/${roleId}`;
  
  try {
    const response = await fetch(`https://discord.com/api/v10${endpoint}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bot ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        color: color,
        // You can also update other role properties here if needed
        // name: 'Role Name',
        // hoist: false,
        // mentionable: false,
        // permissions: '0',
      }),
    });
    
    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`Discord API error: ${response.status} - ${JSON.stringify(errorData)}`);
    }

    
    return await response.json();
  } catch (error) {
    console.error('Error changing role color:', error);
    throw error;
  }
}



/**
 * Interactions endpoint URL where Discord will send HTTP requests
 * Parse request body and verifies incoming requests using discord-interactions package
 */
app.post('/interactions', verifyKeyMiddleware(process.env.PUBLIC_KEY), async function (req, res) {
  // Interaction id, type and data
  const { id, type, data } = req.body;
  /**
   * Handle verification requests
   */
  if (type === InteractionType.PING) {
    return res.send({ type: InteractionResponseType.PONG });
  }

  /**
   * Handle slash command requests
   * See https://discord.com/developers/docs/interactions/application-commands#slash-commands
   */
  if (type === InteractionType.APPLICATION_COMMAND) {
    const { name } = data;

    const options = data.options || [];
    // "test" command
    if (name === 'color') {
        
      try {
            // color assignment here
           
        // Assuming your command has options for role_id and color
        // You'll need to set up these options in your command registration
        // const roleId = options?.find(opt => opt.name === 'role')?.value;
        const color = options?.find(opt => opt.name === 'hex')?.value;
        
        // For testing, you can hardcode values or use the command options
        //const roleId = process.env.TARGET_ROLE_ID; // Hardcoded for testing
        
        // Get the guild ID from the interaction
        
        
        if (!process.env.GUILD_ID) {
          return res.send({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              flags: InteractionResponseFlags.IS_COMPONENTS_V2,
              components: [
                {
                  type: MessageComponentTypes.TEXT_DISPLAY,
                  content: 'This command can only be used in a server!'
                }
              ]
            },
          });
        }
        
        // You should check permissions here
        
        // Change the role color
        const updatedRole = await changeRoleColor(
          process.env.GUILD_ID, 
          process.env.TARGET_ROLE_ID, 
          color, 
          process.env.DISCORD_TOKEN // Your bot token from .env
        );




            return res.send({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: {
                flags: InteractionResponseFlags.IS_COMPONENTS_V2,
                components: [
                  {
                   type: MessageComponentTypes.TEXT_DISPLAY,
                   content: `Successfully Larped the miku!`
                  }
                ]
              },
            });
        } catch (error) {
            console.error('API Error updating role color:', error);
            return res.send({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: {
                flags: InteractionResponseFlags.IS_COMPONENTS_V2,
                components: [
                  {
                   type: MessageComponentTypes.TEXT_DISPLAY,
                   content: `Error: Invalid format. Valid example: "ff00aa"`
                  }
                ]
              },
            });
          }

      /*
      // Send a message into the channel where command was triggered from
      return res.send({
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          flags: InteractionResponseFlags.IS_COMPONENTS_V2,
          components: [
            {
              type: MessageComponentTypes.TEXT_DISPLAY,
              // Fetches a random emoji to send from a helper function
              // content: `kys fucker ${getRandomEmoji()}`
              content: `ok now how does this work`
            }
          ]
        },
      });*/
    }

    console.error(`unknown command: ${name}`);
    return res.status(400).json({ error: 'unknown command' });
  }


  console.error('unknown interaction type', type);
  return res.status(400).json({ error: 'unknown interaction type' });
});

app.listen(PORT, () => {
  console.log('Listening on port', PORT);
});


