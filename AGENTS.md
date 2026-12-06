<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep Mero's untrusted conversation filtering in a pure helper so it can be tested independently.
- Keep push destination validation in a pure helper shared by subscription writes and the server sender, so stored endpoints are rechecked before delivery.
- Keep grade-feed fetching restricted to the configured Grade Garden host, because the server must not contact caller-selected destinations.
