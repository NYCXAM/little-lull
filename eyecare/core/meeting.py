"""Whether the user is in a meeting or a call, told only by others using the microphone or a camera."""
GRACE_S = 30  # muted for a moment, or one call ends and the next begins
ENDLESS_S = 3 * 3600  # nobody meets that long without a break: some program just keeps the microphone
# People leave a voice channel open for a whole evening. That is company, not a meeting, and the eyes need their breaks.
CASUAL = {"discord.exe", "discordptb.exe", "discordcanary.exe", "com.hnc.discord", "com.hnc.discordptb", "com.hnc.discordcanary"}


def in_call(use):
    """Whether what is known of the microphone and the cameras looks like a meeting. Without a name it does."""
    return bool((use.microphone or use.camera) and (not use.apps or set(use.apps) - CASUAL))


class Meeting:
    def __init__(self):
        self.lasted = 0  # seconds of this use, short gaps included
        self.gap = 0

    def tick(self, used, elapsed=1):
        """`used`: whether another program uses a microphone or a camera, None when it cannot be told. Returns whether to keep quiet."""
        if elapsed > GRACE_S:  # the computer slept
            self.lasted = 0
        if used:
            self.gap = 0
            self.lasted += elapsed
        else:
            self.gap += elapsed
            self.lasted = self.lasted + elapsed if self.lasted and self.gap < GRACE_S else 0
        return 0 < self.lasted < ENDLESS_S
