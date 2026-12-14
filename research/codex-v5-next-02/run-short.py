import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).parent))
import short

if __name__ == "__main__":
    output = Path(sys.argv[1])
    output.mkdir(parents=True, exist_ok=False)
    short.output = output
    with sync_playwright() as pw:
        orig_launch = pw.chromium.launch_persistent_context
        def patched_launch(user_data_dir, **kwargs):
            if kwargs.get("executable_path") and not os.path.exists(kwargs["executable_path"]):
                kwargs.pop("executable_path", None)
            return orig_launch(user_data_dir, **kwargs)
        pw.chromium.launch_persistent_context = patched_launch
        short.pw = pw
        for i in range(2):
            short.run("short", i, 76)
