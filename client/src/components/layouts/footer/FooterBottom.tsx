import Copyright from "./Copyright";
import ProjectGithubLink from "./ProjectGithubLink";

export default function FooterBottom() {
    return (
        <footer className="border-t border-border bg-white pb-20 md:pb-0">
            <div className="flex flex-col items-center justify-between gap-3 px-4 py-5 text-center sm:flex-row sm:text-left md:px-8">
                <Copyright />

                <nav aria-label="Project link">
                    <ProjectGithubLink />
                </nav>
            </div>
        </footer>
    );
}
