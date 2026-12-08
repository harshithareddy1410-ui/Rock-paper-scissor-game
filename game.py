import random


def play_game():
    print("\n==============================")
    print("     NUMBER GUESSING GAME")
    print("==============================")
    print("1. Easy   - 1 to 50   - 10 attempts")
    print("2. Medium - 1 to 100  - 7 attempts")
    print("3. Hard   - 1 to 200  - 5 attempts")

    # Difficulty selection
    while True:
        choice = input("\nChoose difficulty (1/2/3): ").strip()

        if choice == "1":
            max_number = 50
            max_attempts = 10
            difficulty = "Easy"
            break

        elif choice == "2":
            max_number = 100
            max_attempts = 7
            difficulty = "Medium"
            break

        elif choice == "3":
            max_number = 200
            max_attempts = 5
            difficulty = "Hard"
            break

        else:
            print("Invalid choice! Please enter 1, 2, or 3.")

    # Generate random number
    secret_number = random.randint(1, max_number)

    attempts = 0

    print("\nDifficulty:", difficulty)
    print("Guess a number between 1 and", max_number)
    print("You have", max_attempts, "attempts.")

    # Game loop
    while attempts < max_attempts:

        # Get valid integer input
        while True:
            user_input = input("\nEnter your guess: ").strip()

            try:
                guess = int(user_input)
            except ValueError:
                print("Invalid input! Please enter a whole number.")
                continue

            if guess < 1 or guess > max_number:
                print("Please enter a number between 1 and", max_number)
                continue

            break

        attempts += 1

        # Check the guess
        if guess == secret_number:
            print("\nYOU WON!")
            print("The number was:", secret_number)
            print("You guessed it in", attempts, "attempt(s).")
            return

        # Calculate how close the guess is
        difference = abs(secret_number - guess)

        if difference <= 5:
            print("HOT!")
        elif difference <= 15:
            print("WARM!")
        else:
            print("COLD!")

        # Give higher/lower hint
        if guess < secret_number:
            print("Try a higher number.")
        else:
            print("Try a lower number.")

        print("Attempts:", attempts, "/", max_attempts)

    # If all attempts are used
    print("\nGAME OVER!")
    print("The correct number was:", secret_number)


# Main program
while True:
    play_game()

    # Play again option
    while True:
        again = input("\nDo you want to play again? (y/n): ").strip().lower()

        if again == "y":
            break

        elif again == "n":
            print("\nThanks for playing!")
            print("Goodbye!")
            quit()

        else:
            print("Please enter only 'y' or 'n'.")