const login = require("fca-unofficial");
const fs = require("fs");
const yts = require("youtube-search-api");
const ytdl = require("ytdl-core");
const axios = require("axios");

// আপনার AppState (Cookie) এখানে থাকবে
const appState = JSON.parse(fs.readFileSync('appstate.json', 'utf8'));

login({appState}, (err, api) => {
    if(err) return console.error(err);

    api.setOptions({listenEvents: true});

    api.listenMqtt(async (err, event) => {
        if(err) return console.error(err);

        // ১. নতুন মেম্বার জয়েন করলে Welcome জানানো
        if (event.type === "event" && event.logMessageType === "log:subscribe") {
            api.sendMessage("স্বাগতম আমাদের গ্রুপে! আশা করি আপনার সময় ভালো কাটবে। 😊", event.threadID);
        }

        // ২. মেম্বার লিভ নিলে আবার অ্যাড করা (সতর্কতা: আইডি ব্লক হতে পারে)
        if (event.type === "event" && event.logMessageType === "log:unsubscribe") {
            let leftID = event.logMessageData.leftParticipantFbId;
            api.addUserToGroup(leftID, event.threadID, (err) => {
                if(!err) api.sendMessage("পালিয়ে যাওয়ার চেষ্টা করবেন না! আপনাকে আবার অ্যাড করা হলো। 😉", event.threadID);
            });
        }

        if (event.type === "message") {
            let msg = event.body.toLowerCase();

            // ৩. গান ডাউনলোড (Music Feature)
            if (msg.startsWith("music ")) {
                let songName = msg.replace("music ", "");
                api.sendMessage(`🔍 "${songName}" গানটি খুঁজছি...`, event.threadID);
                
                const searchResults = await yts.GetListByKeyword(songName, false, 1);
                const videoID = searchResults.items[0].id;
                const url = `https://www.youtube.com/watch?v=${videoID}`;
                
                const stream = ytdl(url, { filter: 'audioonly' });
                const path = __dirname + `/song.mp3`;

                stream.pipe(fs.createWriteStream(path)).on('finish', () => {
                    api.sendMessage({ attachment: fs.createReadStream(path) }, event.threadID);
                });
            }

            // ৪. মেয়ের মতো কথা বলা (Simsimi বা AI ব্যবহার করে)
            else if (!msg.startsWith("/")) { 
                try {
                    // সিমসিমি বা অন্য ফ্রি API ব্যবহার করে উত্তর আনা
                    const res = await axios.get(`https://api.simsimi.vn/v1/simtalk?text=${encodeURIComponent(msg)}&lc=bn`);
                    let reply = res.data.message;
                    api.sendMessage(reply, event.threadID);
                } catch (e) {
                    api.sendMessage("হুম বলো, শুনতেছি...", event.threadID);
                }
            }
        }
    });
});
