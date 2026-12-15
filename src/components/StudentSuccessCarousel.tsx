import { useEffect, useRef, useState } from 'react';

import {
  studentSuccessApi,
  type PublicStudentSuccess
} from '../api/studentSuccessApi';

import './StudentSuccessCarousel.css';

function SuccessCard({
  story
}: {
  story: PublicStudentSuccess
}) {
  const [failed, setFailed] = useState(false);

  return (
    <article className="brit-success-card">

      <div className="brit-success-card-top">

        {story.photo && !failed ? (
          <img
            className="brit-success-photo"
            src={studentSuccessApi.photoUrl(story.photo)}
            alt={story.name}
            decoding="async"
            onError={() => setFailed(true)}
          />
        ) : (
          <div
            className="brit-success-photo brit-success-placeholder"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 48 48"
              width="36"
              height="36"
              fill="currentColor"
            >
              <circle cx="24" cy="15" r="8" />
              <path d="M9 42v-5a15 15 0 0 1 30 0v5z" />
            </svg>
          </div>
        )}

      </div>

      <h3>{story.name}</h3>

      <p className="brit-success-role">
        {story.role}
      </p>

      <p className="brit-success-company-name">
        {story.company}
      </p>

      <p className="brit-success-course">
        {story.course}
      </p>

    </article>
  );
}

export default function StudentSuccessCarousel() {

  const [stories, setStories] =
    useState<PublicStudentSuccess[]>([]);


  useEffect(() => {
    const controller = new AbortController();

    studentSuccessApi
      .getPublic(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setStories(data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setStories([]);
        }
      });

    return () => controller.abort();
  }, []);

  const viewportRef = useRef<HTMLDivElement>(null);

  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    const viewport = viewportRef.current;

    if (!viewport) return;

    const checkOverflow = () => {
      setAnimate(
        viewport.scrollWidth > viewport.clientWidth + 2
      );
    };

    checkOverflow();

    const observer = new ResizeObserver(checkOverflow);

    observer.observe(viewport);

    if (viewport.firstElementChild) {
      observer.observe(viewport.firstElementChild);
    }

    return () => observer.disconnect();
  }, [stories]);

  useEffect(() => {
    const viewport = viewportRef.current;

    if (!viewport || !animate) return;

    let direction = 1;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    );

    const timer = window.setInterval(() => {
      if (
        reducedMotion.matches ||
        viewport.matches(':hover') ||
        viewport.matches(':focus-within') ||
        document.hidden
      ) return;

      const max =
        viewport.scrollWidth - viewport.clientWidth;

      if (max <= 0) return;

      if (viewport.scrollLeft >= max - 1) {
        direction = -1;
      } else if (viewport.scrollLeft <= 0) {
        direction = 1;
      }

      viewport.scrollLeft += direction;

    }, 30);

    return () => window.clearInterval(timer);

  }, [animate, stories]);

  if (stories.length === 0) return null;

  return (
    <section
      className="brit-success"
      aria-labelledby="brit-success-title"
    >

      <div className="brit-success-heading">

        <div>
          <p className="brit-success-kicker">
            THE BRIT INSTITUTE JOURNEY
          </p>

          <h2 id="brit-success-title">
            Celebrating Our Learners’ Success
          </h2>

          <p>
            Inspiring journeys. Meaningful achievements.
          </p>
        </div>

      </div>

      <div
        ref={viewportRef}
        className="brit-success-viewport"
        tabIndex={0}
        aria-label="Student success stories"
      >
        <div className="brit-success-track">

          <div className="brit-success-group">

            {stories.map(story => (
              <div key={story.id}>
                <SuccessCard story={story} />
              </div>
            ))}

          </div>

        </div>
      </div>

    </section>
  );
}
