from typing import Optional
from app.config import settings


def get_chat_llm():
    """Return a LangChain chat model (Gemini or OpenAI) if an API key is configured."""
    provider = (settings.llm_provider or "gemini").lower()
    gemini_key = settings.gemini_api_key or settings.google_api_key
    if provider == "gemini" and gemini_key:
        from langchain_google_genai import ChatGoogleGenerativeAI
        return ChatGoogleGenerativeAI(
            model="gemini-2.0-flash",
            google_api_key=gemini_key,
            temperature=0.2,
        )
    if settings.openai_api_key:
        from langchain_openai import ChatOpenAI
        return ChatOpenAI(
            model="gpt-4o-mini",
            api_key=settings.openai_api_key,
            temperature=0.2,
        )
    if gemini_key:
        from langchain_google_genai import ChatGoogleGenerativeAI
        return ChatGoogleGenerativeAI(
            model="gemini-2.0-flash",
            google_api_key=gemini_key,
            temperature=0.2,
        )
    return None


def invoke_llm_text(prompt: str) -> Optional[str]:
    llm = get_chat_llm()
    if llm is None:
        return None
    try:
        res = llm.invoke(prompt)
        return res.content if hasattr(res, "content") else str(res)
    except Exception:
        return None
