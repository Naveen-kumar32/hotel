import { useRef, useState } from 'react';
import { gsap, ScrollTrigger, useGSAP, useScrollReveals } from '../animations/animations';
import { amenities } from '../data/amenities';
import SectionHeading from './ui/SectionHeading';
import Media from './ui/Media';
import './Amenities.css';

export default function Amenities() {
  const root = useRef(null);
  const [feature, ...rest] = amenities;
  const [active, setActive] = useState(0);
  useScrollReveals(root);

  // The item nearest the middle of the viewport drives the sticky image
  useGSAP(
    () => {
      const triggers = gsap.utils.toArray('[data-amenity]', root.current).map((el, i) =>
        ScrollTrigger.create({
          trigger: el,
          start: 'top 60%',
          end: 'bottom 60%',
          onToggle: (self) => self.isActive && setActive(i),
        })
      );
      return () => triggers.forEach((t) => t.kill());
    },
    { scope: root }
  );

  return (
    <section className="amenities section" id="amenities" ref={root} aria-labelledby="amenities-title">
      <div className="container">
        <div className="amenities__head">
          <SectionHeading index="08" label="Amenities" id="amenities-title" lines={['A private world,', <>above <em>the water.</em></>]} />
          <p className="amenities__intro" data-reveal="up">
            Six spaces for residents only, from the infinity pool on the podium terrace to a twelve-seat private dining room.
          </p>
        </div>
      </div>

      {/* Feature: infinity pool */}
      <figure className="amenities__feature">
        <div className="amenities__feature-frame frame" data-reveal="image">
          <div className="frame__inner" data-parallax="0.16">
            <Media image={feature.image} sizes="100vw" />
          </div>
          <div className="amenities__feature-shade" aria-hidden="true" />
        </div>
        <figcaption className="amenities__feature-text container">
          <span className="label">
            {feature.index} — {feature.level}
          </span>
          <h3 className="amenities__feature-title" data-reveal="lines">
            <span className="line-mask">
              <span>{feature.name}</span>
            </span>
          </h3>
          <p data-reveal="up">{feature.description}</p>
        </figcaption>
      </figure>

      {/* Sticky stage + list */}
      <div className="container amenities__split">
        <div className="amenities__stage" aria-hidden="true">
          {rest.map((a, i) => (
            <div key={a.id} className={`amenities__stage-img ${active === i ? 'is-active' : ''}`}>
              <Media image={a.image} sizes="50vw" />
            </div>
          ))}
          <span className="amenities__stage-count label">
            {rest[active].index} / {String(amenities.length).padStart(2, '0')}
          </span>
        </div>

        <ol className="amenities__list">
          {rest.map((a, i) => (
            <li
              key={a.id}
              className={`amenity ${active === i ? 'is-active' : ''}`}
              data-amenity
              onPointerEnter={() => setActive(i)}
            >
              <div className="amenity__media frame">
                <Media image={a.image} sizes="100vw" />
              </div>
              <span className="label amenity__index">{a.index}</span>
              <div className="amenity__text">
                <h3 className="amenity__name">{a.name}</h3>
                <p className="label amenity__level">{a.level}</p>
                <p className="amenity__desc">{a.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
