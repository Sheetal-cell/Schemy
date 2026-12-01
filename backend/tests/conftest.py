import os


# Unit tests must not depend on a developer's local .env selecting a live LLM.
os.environ["LLM_PROVIDER"] = "fake"
