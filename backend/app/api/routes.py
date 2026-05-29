from fastapi import APIRouter, HTTPException, Depends
import asyncio
from app.models.schemas import ReviewRequest, ReviewResult
from app.services.github_svc import GitHubService
from app.services.reviewer import AIRreviewer
from app.auth.routes import get_current_user
from app.config import config

router = APIRouter(prefix="/api", tags=["review"])
review_lock = asyncio.Lock()


@router.post("/pr/info", response_model=dict)
async def get_pr_info(request: ReviewRequest, user: dict = Depends(get_current_user)):
    gh = GitHubService(token=request.github_token or config.GITHUB_TOKEN)
    try:
        owner, repo, pr_number = GitHubService.parse_pr_url(request.pr_url)
        info = await gh.get_pr_info(owner, repo, pr_number)
        return info
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"GitHub API error: {str(e)}")
    finally:
        await gh.close()


@router.post("/review", response_model=ReviewResult)
async def review_pr(request: ReviewRequest, user: dict = Depends(get_current_user)):
    if review_lock.locked():
        raise HTTPException(status_code=429, detail="有其他审查正在进行中，请稍后重试")

    api_key = request.api_key or config.DEFAULT_API_KEY
    if not api_key:
        raise HTTPException(status_code=400, detail="未提供 API Key")

    async with review_lock:
        gh = GitHubService(token=request.github_token or config.GITHUB_TOKEN)
        try:
            owner, repo, pr_number = GitHubService.parse_pr_url(request.pr_url)
            pr_info = await gh.get_pr_info(owner, repo, pr_number)
            files = await gh.get_pr_files(owner, repo, pr_number)
            diff = await gh.get_pr_diff(owner, repo, pr_number)

            reviewer = AIRreviewer(api_key=api_key, model=request.model)
            result = await reviewer.review(
                pr_title=pr_info["title"],
                pr_url=request.pr_url,
                repo=f"{owner}/{repo}",
                pr_number=pr_number,
                changed_files=pr_info["changed_files"],
                additions=pr_info["additions"],
                deletions=pr_info["deletions"],
                files=files,
                diff_text=diff,
            )
            return result
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Review failed: {str(e)}")
        finally:
            await gh.close()
